import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";
import { generateQuizV2 } from "@/lib/quizv2/generate";
import { z } from "zod";

export async function POST(req: NextRequest) {
  const supabase = await createServerClient();
  try {
    const body = await req.json();

    const topic = z.string().min(2).parse(body?.topic);
    const rawCount = Number(body?.count ?? 5);
    const count = Math.max(1, Math.min(12, Number.isFinite(rawCount) ? rawCount : 5));

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const quiz = await generateQuizV2({ topic, count });

    const { data, error } = await supabase
      .from("solo_sessions")
      .insert({ student_id: session.user.id, topic, count, quiz })
      .select("id")
      .maybeSingle();
    if (error) throw error;

    return NextResponse.json({ sessionId: data?.id, quiz });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "unexpected_error" }, { status: 400 });
  }
}

