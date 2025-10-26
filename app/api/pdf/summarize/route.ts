import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";
import pdf from "pdf-parse";

// Split long text into manageable pieces
function chunkText(str: string, size = 12000) {
  const chunks: string[] = [];
  for (let i = 0; i < str.length; i += size) chunks.push(str.slice(i, i + size));
  return chunks;
}

export async function POST(req: Request) {
  const supabase = await createServerClient();

  // 1️⃣ Auth
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 2️⃣ Parse form data
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const userPrompt = (formData.get("prompt") as string) || null;
    const model = (formData.get("model") as string) || "gpt-4o-mini";
    const title = (formData.get("title") as string) || null;

    if (!file)
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    
    // Accept PDF or text files
    const allowedTypes = ["application/pdf", "text/plain"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Only PDF and text files are allowed" },
        { status: 400 }
      );
    }

    // 3️⃣ Upload to Supabase Storage (bucket: pdfs - handles both PDF and text files)
    const ts = Date.now();
    const safe = file.name.replace(/[^\w.\-]+/g, "_");
    const storagePath = `${user.id}/${ts}_${safe}`;

    const ab = await file.arrayBuffer();
    // @ts-ignore
    const buffer = Buffer.from(ab);

    const { error: uploadError } = await supabase
      .storage.from("pdfs")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError)
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 },
      );

    // 4️⃣ Extract text content based on file type
    let textContent = "";
    
    try {
      if (file.type === "text/plain") {
        // For text files, simply decode the buffer
        textContent = buffer.toString("utf-8");
      } else if (file.type === "application/pdf") {
        // For PDFs, use pdf-parse to extract text
        const pdfData = await pdf(buffer);
        textContent = pdfData.text;
        
        if (!textContent || textContent.trim().length === 0) {
          throw new Error("Could not extract text from PDF. The PDF might be scanned or image-based.");
        }
      }
    } catch (extractError: any) {
      console.error("Text extraction error:", extractError);
      
      // Store with error status
      const { data: errorRow } = await supabase
        .from("pdf_summaries")
        .insert({
          user_id: user.id,
          file_path: storagePath,
          file_name: file.name,
          title,
          model,
          prompt: userPrompt,
          status: "error",
          error_message: `Text extraction failed: ${extractError.message}`,
        })
        .select()
        .single();

      return NextResponse.json(
        { 
          error: `Failed to extract text: ${extractError.message}`,
          id: errorRow?.id 
        },
        { status: 400 }
      );
    }

    // 5️⃣ Generate summary with SiliconFlow AI (with chunking for large documents)
    let summary = "";
    let tokensUsed = 0;
    let status = "done";
    let errorMessage = null;

    try {
      const apiUrl = process.env.SILICONFLOW_API_URL 
        ? `${process.env.SILICONFLOW_API_URL}/chat/completions`
        : "https://api.siliconflow.com/v1/chat/completions";
      const apiKey = process.env.SILICONFLOW_API_KEY;
      const aiModel = process.env.SILICONFLOW_MODEL || model || "openai/gpt-oss-20b";

      if (!apiKey) {
        throw new Error("SILICONFLOW_API_KEY not configured");
      }

      const systemPrompt = userPrompt 
        ? `You are a helpful AI assistant that summarizes documents. ${userPrompt}`
        : "You are a helpful AI assistant that summarizes documents. Provide a clear, concise summary of the key points, main ideas, and important details.";

      // Check if document needs chunking (> 12k characters)
      const chunks = chunkText(textContent, 12000);
      
      if (chunks.length === 1) {
        // Single chunk - process normally
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: aiModel,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Please summarize the following document:\n\n${textContent}` }
            ],
            temperature: 0.7,
            max_tokens: 1000,
          }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`AI API error: ${response.status} - ${errorText}`);
        }

        const completion = await response.json();
        summary = completion.choices?.[0]?.message?.content || "No summary generated.";
        tokensUsed = completion.usage?.total_tokens || 0;
      } else {
        // Multiple chunks - summarize each chunk then create final summary
        console.log(`Large document detected: ${chunks.length} chunks`);
        const chunkSummaries: string[] = [];

        for (let i = 0; i < chunks.length; i++) {
          const chunkResponse = await fetch(apiUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
              model: aiModel,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Summarize this section (part ${i + 1} of ${chunks.length}):\n\n${chunks[i]}` }
              ],
              temperature: 0.7,
              max_tokens: 500,
            }),
          });

          if (!chunkResponse.ok) {
            const errorText = await chunkResponse.text();
            throw new Error(`AI API error on chunk ${i + 1}: ${chunkResponse.status} - ${errorText}`);
          }

          const chunkCompletion = await chunkResponse.json();
          const chunkSummary = chunkCompletion.choices?.[0]?.message?.content || "";
          chunkSummaries.push(chunkSummary);
          tokensUsed += chunkCompletion.usage?.total_tokens || 0;
        }

        // Combine chunk summaries into final comprehensive summary
        const combinedText = chunkSummaries.join("\n\n");
        const finalResponse = await fetch(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: aiModel,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: `Create a comprehensive summary by combining these section summaries:\n\n${combinedText}` }
            ],
            temperature: 0.7,
            max_tokens: 1000,
          }),
        });

        if (!finalResponse.ok) {
          const errorText = await finalResponse.text();
          throw new Error(`AI API error on final summary: ${finalResponse.status} - ${errorText}`);
        }

        const finalCompletion = await finalResponse.json();
        summary = finalCompletion.choices?.[0]?.message?.content || "No summary generated.";
        tokensUsed += finalCompletion.usage?.total_tokens || 0;
      }
    } catch (aiError: any) {
      console.error("SiliconFlow AI Error:", aiError);
      status = "error";
      errorMessage = aiError.message || "Failed to generate summary";
      summary = "";
    }

    // 6️⃣ Store file metadata with summary
    const { data: row, error: insertError } = await supabase
      .from("pdf_summaries")
      .insert({
        user_id: user.id,
        file_path: storagePath,
        file_name: file.name,
        title,
        model,
        prompt: userPrompt,
        summary,
        status,
        error_message: errorMessage,
        tokens_used: tokensUsed,
      })
      .select()
      .single();

    if (insertError)
      return NextResponse.json({ error: insertError.message }, { status: 500 });

    return NextResponse.json({ 
      ok: true, 
      id: row.id, 
      file_path: storagePath,
      file_name: file.name,
      summary: row.summary,
      status: row.status
    });
  } catch (e: any) {
    return NextResponse.json(
      { error: e?.message || "Unknown error" },
      { status: 500 },
    );
  }
}

