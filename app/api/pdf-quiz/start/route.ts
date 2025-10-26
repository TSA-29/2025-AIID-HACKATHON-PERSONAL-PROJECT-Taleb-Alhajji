import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";
import pdf from "pdf-parse";
import { chatJSON } from "@/lib/quizv2/llm";

// Split long text into manageable pieces
function chunkText(str: string, size = 12000) {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) chunks.push(str.slice(i, i + size));
  return chunks;
}

// Generate quiz from PDF content
async function generatePDFQuiz(content: string, count: number) {
  const JSON_SCHEMA = `{
  "topic": string,
  "questions": [
    {
      "id": string,
      "type": "multiple_choice" | "true_false" | "short_answer",
      "difficulty": "easy" | "medium" | "hard",
      "question": string,
      "options"?: string[],      // required for multiple_choice, 4 distinct options
      "answer_key": string,      // MCQ: "A"|"B"|"C"|"D"; TF: "true"|"false"; short_answer: concise text
      "keywords"?: string[]      // 3–6 lowercased phrases (used only for fallback)
    }
  ]
}`;

  const SYSTEM = `You are a tutor creating a quiz from provided study material. Return ONE JSON OBJECT (no code fences, not an array).
Schema:
${JSON_SCHEMA}
Rules:
- Exactly ${count} questions based ONLY on the provided content.
- Mix difficulties roughly: 40% easy, 40% medium, 20% hard.
- Mix types: include all three types if possible; MCQs must have 4 options.
- Options must be plausible and not contain the correct letter tag inside the text.
- For MCQ, implicitly map options to A..D in given array order.
- Keep "answer_key" strict as specified above.
- Questions should test understanding of key concepts from the material.
Return ONLY the JSON object.`;

  const USER = `Create ${count} quiz questions from this study material:\n\n${content}`;

  const raw = await chatJSON([
    { role: "system", content: SYSTEM },
    { role: "user", content: USER },
  ]);

  // Normalize the quiz data
  const obj = Array.isArray(raw) ? raw[0] : raw || {};
  const topic = String(obj.topic || "PDF Study Material");
  const qs = Array.isArray(obj.questions) ? obj.questions : [];
  
  const normalized = qs.map((q: any, i: number) => {
    const type = ["multiple_choice", "true_false", "short_answer"].includes(q?.type)
      ? q.type : "short_answer";
    const difficulty = ["easy", "medium", "hard"].includes(q?.difficulty)
      ? q.difficulty : "medium";
    const id = String(q?.id ?? `q${i + 1}`);
    const question = String(q?.question ?? `Question ${i + 1}?`);
    
    let options = Array.isArray(q?.options) ? q.options.map((o: any) => String(o)) : undefined;
    if (type === "multiple_choice") {
      if (!options || options.length !== 4) {
        options = ["Option A", "Option B", "Option C", "Option D"];
      }
    } else {
      options = undefined;
    }
    
    let answer_key = String(q?.answer_key ?? "");
    if (type === "multiple_choice") {
      const letters = ["A", "B", "C", "D"];
      if (!letters.includes(answer_key.toUpperCase())) answer_key = "A";
      answer_key = answer_key.toUpperCase();
    }
    if (type === "true_false") {
      const tf = answer_key.toLowerCase();
      answer_key = (tf === "true" || tf === "false") ? tf : "true";
    }
    
    const keywords = Array.isArray(q?.keywords) ? q.keywords : undefined;
    return { id, type, difficulty, question, options, answer_key, keywords };
  });

  return { topic, questions: normalized };
}

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  
  try {
    // 1. Auth check
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // 2. Parse form data
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const rawCount = Number(formData.get("count") ?? 5);
    const count = Math.max(1, Math.min(12, Number.isFinite(rawCount) ? rawCount : 5));

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are allowed" }, { status: 400 });
    }

    // 3. Extract text from PDF
    const ab = await file.arrayBuffer();
    // @ts-ignore
    const buffer = Buffer.from(ab);
    
    let textContent = "";
    try {
      const pdfData = await pdf(buffer);
      textContent = pdfData.text;
      
      if (!textContent || textContent.trim().length < 50) {
        throw new Error("Could not extract sufficient text from PDF. The PDF might be scanned, image-based, or too short.");
      }
    } catch (extractError: any) {
      console.error("PDF extraction error:", extractError);
      return NextResponse.json(
        { error: `Failed to extract text from PDF: ${extractError.message}` },
        { status: 400 }
      );
    }

    // 4. Upload PDF to storage for reference
    const ts = Date.now();
    const safe = file.name.replace(/[^\w.\-]+/g, "_");
    const storagePath = `${session.user.id}/pdf-quiz/${ts}_${safe}`;

    await supabase.storage.from("pdfs").upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });

    // 5. For very large PDFs, use only the first part (to avoid token limits)
    const maxChars = 15000; // Limit for quiz generation
    const contentForQuiz = textContent.length > maxChars 
      ? textContent.substring(0, maxChars) + "\n\n[Content truncated for quiz generation...]"
      : textContent;

    // 6. Generate quiz from PDF content
    const quiz = await generatePDFQuiz(contentForQuiz, count);

    // 7. Store in database
    const { data, error } = await supabase
      .from("pdf_quiz_sessions")
      .insert({
        student_id: session.user.id,
        file_name: file.name,
        file_path: storagePath,
        count,
        quiz,
        pdf_content: textContent.substring(0, 50000), // Store content for feedback generation
      })
      .select("id")
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json({ 
      ok: true,
      sessionId: data?.id, 
      quiz 
    });

  } catch (e: any) {
    console.error("PDF Quiz generation error:", e);
    return NextResponse.json(
      { error: e?.message ?? "Failed to generate quiz" },
      { status: 500 }
    );
  }
}

