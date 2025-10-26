import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(_req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ items: [] });

  const { data: rows } = await supabase
    .from("run_submissions")
    .select("id, run_id, result, created_at, classroom_runs(topic, classroom_id), classrooms!inner(name)")
    .eq("student_id", session.user.id)
    .order("created_at", { ascending: false });

  const items = (rows ?? []).map(r => ({
    submissionId: r.id,
    topic: (r as any).classroom_runs?.topic ?? "Untitled",
    classroomName: (r as any).classrooms?.name ?? "Classroom",
    taken_at: r.created_at,
    total: r.result?.total ?? 0,
    correct: r.result?.correct ?? 0,
  }));
  return NextResponse.json({ items });
}

