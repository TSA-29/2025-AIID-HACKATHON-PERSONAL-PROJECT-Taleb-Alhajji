import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

type ScoreResult = {
  score_stars: number;                       // 0..10
  feedback: { strengths: string[]; weaknesses: string[] };
  resources: { title: string; url?: string }[];
};

async function callGLMScore(payload: {
  topic: string;
  blocks: any[];
  answers: any;
  studentEmail?: string;
}): Promise<ScoreResult> {
  // 🔧 set your envs in .env.local
  const apiUrl = process.env.GLM_API_URL!;
  const apiKey = process.env.GLM_API_KEY!;

  // Example payload — adjust to your GLM's expected schema
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      task: "score_quiz",
      topic: payload.topic,
      blocks: payload.blocks,
      answers: payload.answers,
      student: payload.studentEmail || "",
    }),
  });

  if (!res.ok) throw new Error(`GLM scoring failed: ${res.status} ${await res.text()}`);
  const json = await res.json();

  // normalize (defensive)
  return {
    score_stars: Math.max(0, Math.min(10, Math.round(json.score_stars ?? 0))),
    feedback: {
      strengths: json?.feedback?.strengths ?? [],
      weaknesses: json?.feedback?.weaknesses ?? [],
    },
    resources: Array.isArray(json?.resources) ? json.resources : [],
  };
}

export async function POST(req: Request) {
  try {
    const supabase = await createServerClient();
    const { runId, classroomId, answers } = await req.json();

    if (!runId || !classroomId || !answers)
      return NextResponse.json({ error: "runId, classroomId, answers required" }, { status: 400 });

    // auth
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    const studentId = session.user.id;

    // ensure student is member of this classroom (prevents random submits)
    const { data: member } = await supabase
      .from("classroom_members")
      .select("student_id")
      .eq("classroom_id", classroomId)
      .eq("student_id", studentId)
      .maybeSingle();
    if (!member) return NextResponse.json({ error: "Not a member of this classroom" }, { status: 403 });

    // fetch run + questions
    const { data: run } = await supabase
      .from("classroom_runs")
      .select("id, topic, status, classroom_id")
      .eq("id", runId)
      .single();
    if (!run || run.status !== "active")
      return NextResponse.json({ error: "Run not active" }, { status: 400 });

    const { data: rq } = await supabase
      .from("run_questions")
      .select("question_data")
      .eq("run_id", runId)
      .single();
    const blocks = rq?.question_data?.blocks ?? [];

    // Optional: fetch student email for the scorer
    const { data: u } = await supabase.auth.getUser();

    // 🔮 GLM scoring
    const scored = await callGLMScore({
      topic: run.topic,
      blocks,
      answers,
      studentEmail: u?.user?.email ?? undefined,
    });

    // upsert participant row (idempotent)
    const { error: upErr } = await supabase
      .from("run_participants")
      .upsert(
        {
          run_id: runId,
          student_id: studentId,
          answers,
          score_stars: scored.score_stars,
          feedback: scored.feedback,
          resources: scored.resources,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "run_id,student_id" }
      );
    if (upErr) throw upErr;

    return NextResponse.json({ ok: true, result: scored });
  } catch (e: any) {
    console.error("submit error:", e);
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status: 500 });
  }
}

