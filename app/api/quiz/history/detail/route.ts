import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const submissionId = new URL(req.url).searchParams.get("submissionId");
  if (!submissionId) return NextResponse.json({ error: "submissionId required" }, { status: 400 });

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: s, error: sErr } = await supabase
    .from("run_submissions")
    .select("id, run_id, result, feedback, created_at")
    .eq("id", submissionId)
    .eq("student_id", session.user.id)
    .maybeSingle();
  if (sErr || !s) return NextResponse.json({ item: null });

  const { data: run } = await supabase
    .from("classroom_runs")
    .select("id, classroom_id, topic, created_at")
    .eq("id", s.run_id)
    .maybeSingle();

  let classroomName: string | null = null;
  if (run?.classroom_id) {
    const { data: cls } = await supabase
      .from("classrooms")
      .select("name")
      .eq("id", run.classroom_id)
      .maybeSingle();
    classroomName = cls?.name ?? null;
  }

  const { data: rq } = await supabase
    .from("run_questions")
    .select("question_data")
    .eq("run_id", s.run_id)
    .maybeSingle();

  return NextResponse.json({
    item: {
      submission_id: s.id,
      run_id: s.run_id,
      classroom_name: classroomName,
      topic: run?.topic ?? rq?.question_data?.topic ?? "Untitled",
      taken_at: s.created_at,
      quiz: rq?.question_data ?? null,
      result: s.result ?? null,
      feedback: s.feedback ?? null,
    }
  });
}

