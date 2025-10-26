import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";
import { gradeQuiz } from "@/lib/quizv2/grade";
import { chatJSON } from "@/lib/quizv2/llm";

// Enhanced feedback for PDF quizzes - includes review topic suggestions
async function makePDFFeedback(quiz: any, result: any, pdfContent: string) {
  try {
    // Get the questions that were answered incorrectly
    const incorrectQuestions = result.per_question
      .filter((pq: any) => !pq.correct)
      .map((pq: any) => {
        const q = quiz.questions.find((qu: any) => qu.id === pq.id);
        return q ? q.question : null;
      })
      .filter((q: any) => q !== null);

    const correctCount = result.correct;
    const totalCount = result.total;
    const percentage = Math.round((correctCount / totalCount) * 100);

    // Generate personalized feedback with review topics
    const SYSTEM = `You are an educational AI providing personalized feedback to a student who just completed a quiz based on their study material. Return a JSON object with feedback.`;

    const USER = `The student scored ${correctCount}/${totalCount} (${percentage}%) on a quiz about their uploaded PDF content.

${incorrectQuestions.length > 0 ? `Questions they got wrong:
${incorrectQuestions.map((q: string, i: number) => `${i + 1}. ${q}`).join('\n')}` : 'They got all questions correct!'}

Based on the PDF content snippet below, provide:
1. "overall_feedback": A brief encouraging message about their performance (1-2 sentences)
2. "review_topics": An array of 3-5 specific topics/concepts from the PDF they should review to improve (be specific, reference actual topics from the material)

PDF Content (first part):
${pdfContent.substring(0, 3000)}

Return JSON format:
{
  "overall_feedback": "string",
  "review_topics": ["topic1", "topic2", "topic3"]
}`;

    const feedback = await chatJSON([
      { role: "system", content: SYSTEM },
      { role: "user", content: USER },
    ]);

    // Ensure feedback has the expected structure
    return {
      overall_feedback: feedback?.overall_feedback || `Great effort! You scored ${percentage}%.`,
      review_topics: Array.isArray(feedback?.review_topics) 
        ? feedback.review_topics 
        : incorrectQuestions.length > 0 
          ? ["Review the concepts related to questions you missed", "Go through the material again", "Practice similar questions"]
          : ["Keep up the great work!", "Review periodically to maintain your knowledge"],
      score_percentage: percentage,
    };
  } catch (error) {
    console.error("Feedback generation error:", error);
    // Fallback feedback
    const percentage = Math.round((result.correct / result.total) * 100);
    return {
      overall_feedback: `You scored ${result.correct}/${result.total} (${percentage}%). ${
        percentage >= 80 
          ? "Excellent work!" 
          : percentage >= 60 
            ? "Good effort, but there's room for improvement."
            : "Keep studying and you'll improve!"
      }`,
      review_topics: [
        "Review the sections of your PDF related to questions you missed",
        "Take notes on key concepts",
        "Try the quiz again after reviewing"
      ],
      score_percentage: percentage,
    };
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  
  try {
    const { sessionId, answers } = await req.json();
    
    if (!sessionId || !Array.isArray(answers)) {
      return NextResponse.json(
        { error: "sessionId and answers required" },
        { status: 400 }
      );
    }

    // Auth check
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Fetch the PDF quiz session
    const { data: row, error: getErr } = await supabase
      .from("pdf_quiz_sessions")
      .select("quiz, student_id, pdf_content")
      .eq("id", sessionId)
      .maybeSingle();

    if (getErr || !row?.quiz) {
      return NextResponse.json({ error: "Quiz session not found" }, { status: 404 });
    }

    if (row.student_id !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Grade the quiz
    const result = gradeQuiz(row.quiz, answers);
    
    // Generate enhanced feedback with review topics
    const feedback = await makePDFFeedback(row.quiz, result, row.pdf_content || "");

    // Update the session with results
    const { error: updErr } = await supabase
      .from("pdf_quiz_sessions")
      .update({ 
        result, 
        feedback,
        completed_at: new Date().toISOString()
      })
      .eq("id", sessionId);

    if (updErr) throw updErr;

    return NextResponse.json({ 
      ok: true, 
      result, 
      feedback 
    });

  } catch (e: any) {
    console.error("PDF Quiz submit error:", e);
    return NextResponse.json(
      { error: e.message ?? "Failed to submit quiz" },
      { status: 500 }
    );
  }
}

