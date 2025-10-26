import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await createServerClient();
    const { runId } = await req.json();
    if (!runId) return NextResponse.json({ error: "runId required" }, { status: 400 });

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    // find run + classroom for ownership check
    const { data: run, error: rErr } = await supabase
      .from("classroom_runs")
      .select("id, classroom_id, status")
      .eq("id", runId)
      .single();
    if (rErr || !run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

    // check teacher owns the classroom
    const { data: klass, error: kErr } = await supabase
      .from("classrooms")
      .select("teacher_id")
      .eq("id", run.classroom_id)
      .single();
    if (kErr || !klass) return NextResponse.json({ error: "Classroom not found" }, { status: 404 });
    if (klass.teacher_id !== session.user.id) return NextResponse.json({ error: "Not owner" }, { status: 403 });

    // end it
    const { error: uErr } = await supabase
      .from("classroom_runs")
      .update({ status: "ended", ended_at: new Date().toISOString() })
      .eq("id", runId);
    if (uErr) return NextResponse.json({ error: uErr.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status: 500 });
  }
}

