import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(_req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ items: [] });

  // classrooms where I'm a teacher
  const { data: myRooms, error: memErr } = await supabase
    .from("classroom_members")
    .select("classroom_id")
    .eq("user_id", session.user.id)
    .eq("role", "teacher");
  if (memErr || !myRooms?.length) return NextResponse.json({ items: [] });

  const classroomIds = myRooms.map(m => m.classroom_id);

  // recent runs from those classrooms
  const { data: runs, error: runErr } = await supabase
    .from("classroom_runs")
    .select("id, classroom_id, topic, created_at")
    .in("classroom_id", classroomIds)
    .order("id", { ascending: false })
    .limit(100);
  if (runErr || !runs?.length) return NextResponse.json({ items: [] });

  const runIds = runs.map(r => r.id);

  // submissions for those runs
  const { data: subsData, error: subErr } = await supabase
    .from("run_submissions")
    .select("run_id, student_id, result, created_at, profiles(email, name)")
    .in("run_id", runIds);
  if (subErr) return NextResponse.json({ items: [] });

  // aggregate
  const items = runs.map(r => {
    const subsForRun = (subsData ?? []).filter(s => s.run_id === r.id);
    const count = subsForRun.length;
    const avg10 = count
      ? Math.round(
          subsForRun.reduce((acc, s) => {
            const t = s.result?.total ?? 0;
            const c = s.result?.correct ?? 0;
            return acc + (t ? c / t : 0);
          }, 0) / count * 10
        )
      : 0;

    return {
      run_id: r.id,
      classroom_id: r.classroom_id,
      topic: r.topic ?? "Untitled",
      created_at: r.created_at ?? null,
      submissions: count,
      avg_score_10: avg10,
      students: subsForRun.map(s => ({
        name: s.profiles?.name ?? "",
        email: s.profiles?.email ?? "",
        score: s.result?.correct ?? 0,
        total: s.result?.total ?? 0,
        at: s.created_at
      })),
    };
  });

  return NextResponse.json({ items });
}
