import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  
  try {
    // Auth check
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch student's PDF quiz sessions, ordered by most recent first
    const { data, error } = await supabase
      .from("pdf_quiz_sessions")
      .select("id, file_name, count, result, feedback, created_at, completed_at")
      .eq("student_id", session.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ 
      ok: true,
      sessions: data || [] 
    });

  } catch (e: any) {
    console.error("PDF Quiz history error:", e);
    return NextResponse.json(
      { error: e.message ?? "Failed to fetch history" },
      { status: 500 }
    );
  }
}

