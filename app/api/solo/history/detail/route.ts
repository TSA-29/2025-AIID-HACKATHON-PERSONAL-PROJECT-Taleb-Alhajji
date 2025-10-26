import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const sessionId = new URL(req.url).searchParams.get("sessionId");
  if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("solo_sessions")
    .select("id, topic, count, quiz, result, feedback, created_at, student_id")
    .eq("id", sessionId)
    .maybeSingle();

  if (error || !data || data.student_id !== session.user.id)
    return NextResponse.json({ item: null });

  return NextResponse.json({ item: data });
}

