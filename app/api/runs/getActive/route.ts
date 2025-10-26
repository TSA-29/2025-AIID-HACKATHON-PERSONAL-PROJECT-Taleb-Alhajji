import { NextResponse } from "next/server"
import { createServerClient } from "@/src/lib/supabase/server"

export async function POST(req: Request) {
  try {
    const supabase = await createServerClient()
    const { classroomId } = await req.json()
    if (!classroomId)
      return NextResponse.json({ error: "Missing classroomId" }, { status: 400 })

    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })

    // verify student belongs to classroom
    const { data: member } = await supabase
      .from("classroom_members")
      .select("classroom_id")
      .eq("classroom_id", classroomId)
      .eq("student_id", session.user.id)
      .single()
    if (!member)
      return NextResponse.json({ error: "Not a member of this classroom" }, { status: 403 })

    // find active run
    const { data: run } = await supabase
      .from("classroom_runs")
      .select("id, topic, status")
      .eq("classroom_id", classroomId)
      .eq("status", "active")
      .order("started_at", { ascending: false })
      .limit(1)
      .single()

    if (!run)
      return NextResponse.json({ active: false })

    // fetch its questions
    const { data: q } = await supabase
      .from("run_questions")
      .select("question_data")
      .eq("run_id", run.id)
      .single()

    return NextResponse.json({
      active: true,
      runId: run.id,
      topic: run.topic,
      blocks: q?.question_data?.blocks || []
    })
  } catch (e: any) {
    console.error("getActive error:", e)
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status: 500 })
  }
}

