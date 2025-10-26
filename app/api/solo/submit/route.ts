import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";
import { gradeQuiz } from "@/lib/quizv2/grade";
import { makeFeedback } from "@/lib/quizv2/feedback";

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  try {
    const { sessionId, answers } = await req.json();
    if (!sessionId || !Array.isArray(answers)) {
      return NextResponse.json({ error: "sessionId and answers required" }, { status: 400 });
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    // fetch the solo quiz
    const { data: row, error: getErr } = await supabase
      .from("solo_sessions")
      .select("quiz, student_id")
      .eq("id", sessionId)
      .maybeSingle();
    if (getErr || !row?.quiz) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (row.student_id !== session.user.id) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const result = gradeQuiz(row.quiz, answers);
    const feedback = await makeFeedback(row.quiz, result);

    const { error: updErr } = await supabase
      .from("solo_sessions")
      .update({ result, feedback })
      .eq("id", sessionId);
    if (updErr) throw updErr;

    return NextResponse.json({ ok: true, result, feedback });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "unexpected_error" }, { status: 400 });
  }
}

