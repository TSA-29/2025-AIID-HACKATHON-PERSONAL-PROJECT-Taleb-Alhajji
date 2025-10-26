import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

/**
 * Universal scores endpoint - works with EITHER run_submissions OR run_participants
 * Fetches student scores for a specific run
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
      console.log("❌ Unauthorized access attempt to scores API");
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    console.log("🔍 Teacher scores API called with runId:", runId);
    console.log("👤 Teacher ID:", session.user.id);

    // Query run_submissions table (new flow)
    let submissions: any[] = [];
    let tableUsed = "none";

    try {
      console.log("📊 Querying run_submissions table...");
      const { data: subData, error: subErr } = await supabase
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
        .eq("run_id", runId)
        .order("created_at", { ascending: false });

      console.log("📥 Query result:", {
        subData: subData ? `${subData.length} records` : 'null',
        subErr: subErr?.message || 'none'
      });

      if (!subErr && subData) {
        tableUsed = "run_submissions";
        submissions = (subData || []).map((sub: any) => ({
          id: sub.id,
          student_id: sub.student_id,
          name: sub.profiles?.display_name || sub.profiles?.name || sub.profiles?.email || "Unknown",
          email: sub.profiles?.email || "",
          score: sub.result?.correct || 0,
          total: sub.result?.total || 0,
          percentage: sub.result?.total > 0
            ? Math.round((sub.result.correct / sub.result.total) * 100)
            : 0,
          submitted_at: sub.created_at,
          feedback: sub.feedback,
          result: sub.result
        }));
        
        console.log("✅ Processed submissions:", submissions.length, "records");
      }
    } catch (e) {
      console.error("❌ Error querying run_submissions:", e);
    }

    // If still no submissions, check if the run even exists
    if (submissions.length === 0) {
      const { data: run } = await supabase
        .from("classroom_runs")
        .select("id, topic, status")
        .eq("id", runId)
        .maybeSingle();

      if (!run) {
        return NextResponse.json({ 
          error: "Run not found",
          items: [],
          tableUsed: "none"
        }, { status: 404 });
      }
    }

    return NextResponse.json({ 
      items: submissions,
      tableUsed,
      count: submissions.length
    });

  } catch (e: any) {
    console.error("Error fetching scores:", e);
    return NextResponse.json({ 
      error: e?.message || "unexpected_error",
      items: [],
      tableUsed: "error"
    }, { status: 500 });
  }
}

