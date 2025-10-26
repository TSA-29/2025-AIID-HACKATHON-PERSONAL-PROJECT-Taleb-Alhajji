import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(_req: NextRequest) {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("solo_sessions")
    .select("id, topic, count, result, created_at")
    .eq("student_id", session.user.id)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const items = (data ?? []).map(s => ({
    sessionId: s.id,
    topic: s.topic,
    taken_at: s.created_at,
    total: s.result?.total ?? 0,
    correct: s.result?.correct ?? 0,
  }));

  return NextResponse.json({ items });
}

