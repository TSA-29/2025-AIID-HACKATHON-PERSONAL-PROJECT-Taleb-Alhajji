import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createServerClient();
  const runId = new URL(req.url).searchParams.get("runId");
  if (!runId) return NextResponse.json({ items: [] });

  const { data, error } = await supabase
    .from("run_submissions")
    .select("id, student_id, result, feedback, created_at, profiles(email, name)")
    .eq("run_id", runId)
    .order("created_at", { ascending: false });

  if (error) return NextResponse.json({ items: [] });
  return NextResponse.json({ items: data ?? [] });
}

