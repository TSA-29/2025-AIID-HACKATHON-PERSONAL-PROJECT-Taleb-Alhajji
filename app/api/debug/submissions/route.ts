import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const runId = new URL(req.url).searchParams.get("runId");
  
  if (!runId) {
    return NextResponse.json({ error: "runId required" }, { status: 400 });
  }

  try {
    console.log("🔍 Debug: Checking submissions for runId:", runId);
    
    // Check if run exists
    const { data: run } = await supabase
      .from("classroom_runs")
      .select("id, topic, status")
      .eq("id", runId)
      .maybeSingle();
    
    if (!run) {
      console.log("❌ Run not found:", runId);
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }
    
    console.log("✅ Run found:", run);
    
    // Check all submissions in run_submissions
    const { data: submissions, error: subErr } = await supabase
      .from("run_submissions")
      .select(`
        id,
        student_id,
        result,
        feedback,
        created_at,
        profiles (
          email,
          name,
          display_name
        )
      `)
      .eq("run_id", runId);
    
    console.log("📊 Submissions query result:", {
      count: submissions?.length || 0,
      error: subErr?.message || 'none',
      sample: submissions?.[0] || 'none'
    });
    
    // Check if teacher has access
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
    
    // Check classroom ownership
    const { data: classroom } = await supabase
      .from("classroom_runs")
      .select("classroom_id")
      .eq("id", runId)
      .single();
    
    const { data: classroomData } = await supabase
      .from("classrooms")
      .select("teacher_id")
      .eq("id", classroom?.classroom_id)
      .single();
    
    if (classroomData?.teacher_id !== session.user.id) {
      console.log("❌ Teacher doesn't own this classroom");
      return NextResponse.json({ error: "unauthorized" }, { status: 403 });
    }
    
    return NextResponse.json({
      run,
      submissions: submissions || [],
      count: submissions?.length || 0,
      teacherId: session.user.id,
      classroomTeacherId: classroomData?.teacher_id
    });
    
  } catch (e: any) {
    console.error("❌ Debug error:", e);
    return NextResponse.json({ error: e?.message || "unexpected_error" }, { status: 500 });
  }
}