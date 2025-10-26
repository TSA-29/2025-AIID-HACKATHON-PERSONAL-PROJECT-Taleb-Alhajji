import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

/**
 * API endpoint to get the latest feedback values for run submissions
 * Returns only the feedback data for all submissions in a run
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
      console.log("❌ Unauthorized access attempt to feedback API");
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    console.log("🔍 Teacher feedback API called with runId:", runId);
    console.log("👤 Teacher ID:", session.user.id);

    // Query run_submissions table to get feedback data
    const { data: submissions, error } = await supabase
      .from("run_submissions")
      .select(`
        id,
        student_id,
        feedback,
        created_at,
        profiles (
          email,
          name,
          display_name
        )
      `)
      .eq("run_id", runId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("❌ Error querying feedback:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Process the data to extract only feedback information
    const feedbackData = (submissions || []).map((sub: any) => ({
      id: sub.id,
      student_id: sub.student_id,
      student_name: sub.profiles?.display_name || sub.profiles?.name || sub.profiles?.email || "Unknown",
      feedback: sub.feedback,
      submitted_at: sub.created_at,
      has_feedback: !!sub.feedback,
      strengths_count: sub.feedback?.strengths?.length || 0,
      weaknesses_count: sub.feedback?.weaknesses?.length || 0,
      tips_count: sub.feedback?.tips?.length || 0,
      resources_count: sub.feedback?.resources?.length || 0
    }));

    return NextResponse.json({ 
      items: feedbackData,
      count: feedbackData.length,
      runId
    });

  } catch (e: any) {
    console.error("Error fetching feedback:", e);
    return NextResponse.json({ 
      error: e?.message || "unexpected_error",
      items: []
    }, { status: 500 });
  }
}