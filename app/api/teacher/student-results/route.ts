import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

/**
 * API endpoint to fetch complete student submission results
 * Returns questions, answers, scores, and feedback for all submissions in a run
 */
export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const runId = new URL(req.url).searchParams.get("runId");
  
  if (!runId) {
    return NextResponse.json({ error: "runId required" }, { status: 400 });
  }

  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      console.log("❌ Unauthorized access attempt to student results API");
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    console.log("🔍 Teacher student results API called with runId:", runId);
    console.log("👤 Teacher ID:", session.user.id);

    // First, get the quiz questions for this run
    const { data: quizData, error: quizError } = await supabase
      .from("run_questions")
      .select("question_data")
      .eq("run_id", runId)
      .maybeSingle();

    if (quizError) {
      console.error("❌ Error fetching quiz data:", quizError);
      return NextResponse.json({ error: quizError.message }, { status: 500 });
    }

    if (!quizData?.question_data) {
      console.log("⚠️ No quiz data found for run:", runId);
      return NextResponse.json({ 
        error: "Quiz not found for this run",
        items: []
      }, { status: 404 });
    }

    // Then, get all student submissions for this run
    const { data: submissions, error: submissionsError } = await supabase
      .from("run_submissions")
      .select(`
        id,
        student_id,
        answers,
        result,
        feedback,
        created_at
      `)
      .eq("run_id", runId)
      .order("created_at", { ascending: false });

    if (submissionsError) {
      console.error("❌ Error fetching submissions:", submissionsError);
      return NextResponse.json({ error: submissionsError.message }, { status: 500 });
    }

    // Get student information for each submission using same approach as classroom members
    const studentResults = [];
    
    // First, get the classroom_id for this run
    const { data: runData } = await supabase
      .from("classroom_runs")
      .select("classroom_id")
      .eq("id", runId)
      .single();
    
    for (const submission of submissions || []) {
      // Get student info using the same approach as get_classroom_members
      const { data: members } = await supabase
        .rpc('get_classroom_members', { p_classroom_id: runData?.classroom_id });
      
      const studentInfo = members?.find((member: any) => member.student_id === submission.student_id);
      
      const studentName = studentInfo?.display_name?.trim() 
        || studentInfo?.email 
        || "Unknown Student";

      // Extract questions from quiz data
      const questions = quizData.question_data.questions || [];
      
      // Map student answers to questions
      const questionResults = questions.map((question: any, index: number) => {
        const studentAnswer = submission.answers?.[index];
        const resultItem = submission.result?.per_question?.[index];
        
        return {
          id: question.id || `q-${index}`,
          question: question.question || question.text || `Question ${index + 1}`,
          user_answer: studentAnswer || "",
          correct_answer: resultItem?.correct_answer || question.answer || "",
          is_correct: resultItem?.is_correct || false
        };
      });

      studentResults.push({
        id: submission.id,
        student_id: submission.student_id,
        student_name: studentName,
        student_email: studentInfo?.email || "",
        submitted_at: submission.created_at,
        score: {
          correct: submission.result?.correct || 0,
          total: submission.result?.total || questions.length,
          percentage: submission.result?.total > 0 
            ? Math.round((submission.result.correct / submission.result.total) * 100)
            : 0
        },
        feedback: submission.feedback,
        questions: questionResults
      });
    }

    return NextResponse.json({ 
      items: studentResults,
      count: studentResults.length,
      runId,
      quiz: quizData.question_data
    });

  } catch (e: any) {
    console.error("Error fetching student results:", e);
    return NextResponse.json({ 
      error: e?.message || "unexpected_error",
      items: []
    }, { status: 500 });
  }
}