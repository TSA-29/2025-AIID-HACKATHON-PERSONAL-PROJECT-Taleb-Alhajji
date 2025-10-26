import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export const runtime = "edge";

/**
 * GET /api/teacher/my-classrooms
 * 
 * Returns all classrooms for the authenticated teacher
 */
export async function GET() {
  try {
    const supabase = await createServerClient();
    
    // Check authentication
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    // Verify teacher role
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", session.user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Profile not found" },
        { status: 401 }
      );
    }

    if (profile.role !== "teacher") {
      return NextResponse.json(
        { error: "Teacher role required" },
        { status: 403 }
      );
    }

    // Fetch classrooms for this teacher
    const { data: classrooms, error: classroomsError } = await supabase
      .from("classrooms")
      .select("id, name, join_code, created_at")
      .eq("teacher_id", session.user.id)
      .order("created_at", { ascending: false });

    if (classroomsError) {
      console.error("Error fetching classrooms:", classroomsError);
      return NextResponse.json(
        { error: classroomsError.message || "Failed to fetch classrooms" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      items: classrooms || [],
    });
  } catch (e: any) {
    console.error("my-classrooms error:", e);
    return NextResponse.json(
      { error: e?.message || "Unexpected error" },
      { status: 500 }
    );
  }
}

