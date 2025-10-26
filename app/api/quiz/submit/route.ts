import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";
import { gradeQuiz } from "@/lib/quizv2/grade";
import { makeFeedback } from "@/lib/quizv2/feedback";

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  try {
    const body = await req.json();
    const runId = body?.runId;
    const answers = Array.isArray(body?.answers) ? body.answers : null;
    if (!runId || !answers) return NextResponse.json({ error: "runId and answers required" }, { status: 400 });

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { data: rq } = await supabase
      .from("run_questions")
      .select("question_data")
      .eq("run_id", runId)
      .maybeSingle();
    if (!rq?.question_data?.questions) return NextResponse.json({ error: "quiz_not_found_for_run" }, { status: 404 });

    const quiz = rq.question_data;
    const result = gradeQuiz(quiz, answers);
    const feedback = await makeFeedback(quiz, result);

    // persist (upsert) - with detailed logging
    console.log("💾 Saving submission:", { runId, studentId: session.user.id, resultPreview: result });
    
    const { data: saveData, error: upErr } = await supabase
      .from("run_submissions")
      .upsert(
        {
          run_id: runId,
          student_id: session.user.id,
          answers,
          result,
          feedback,
        },
        { onConflict: "run_id,student_id" }
      )
      .select();
    
    if (upErr) {
      console.error("❌ Failed to save submission:", upErr);
      console.error("Full error details:", JSON.stringify(upErr, null, 2));
      // Still return results to student even if save fails
      return NextResponse.json({ 
        ok: true, 
        result, 
        feedback,
        warning: "Results not saved: " + upErr.message 
      });
    }

    console.log("✅ Submission saved successfully:", saveData);
    return NextResponse.json({ ok: true, result, feedback, saved: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "unexpected_error" }, { status: 400 });
  }
}
