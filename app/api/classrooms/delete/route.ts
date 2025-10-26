import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  try {
    const { classroomId } = await req.json();
    if (!classroomId) return NextResponse.json({ error: "classroomId required" }, { status: 400 });

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    // Ensure requester is a teacher in this classroom
    const { data: member, error: mErr } = await supabase
      .from("classroom_members")
      .select("role")
      .eq("classroom_id", classroomId)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (mErr || !member || member.role !== "teacher") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    // Delete in safe order (if FKs don't cascade)
    // 1) gather runs
    const { data: runs } = await supabase
      .from("classroom_runs")
      .select("id")
      .eq("classroom_id", classroomId);

    const runIds = (runs ?? []).map(r => r.id);
    if (runIds.length) {
      await supabase.from("run_submissions").delete().in("run_id", runIds);
      await supabase.from("run_questions").delete().in("run_id", runIds);
      await supabase.from("classroom_runs").delete().in("id", runIds);
    }

    // 2) remove all members
    await supabase.from("classroom_members").delete().eq("classroom_id", classroomId);

    // 3) delete classroom
    const { error: delErr } = await supabase.from("classrooms").delete().eq("id", classroomId);
    if (delErr) throw delErr;

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "unexpected_error" }, { status: 400 });
  }
}

