import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const runId = new URL(req.url).searchParams.get("runId");

  if (!runId) return NextResponse.json({ error: "runId required" }, { status: 400 });

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data, error } = await supabase
    .from("run_submissions")
    .select("id, result, feedback, created_at")
    .eq("run_id", runId)
    .eq("student_id", session.user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return NextResponse.json({ submission: null });
  return NextResponse.json({ submission: data });
}

