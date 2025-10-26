import { NextResponse } from "next/server";
import { createServerClient } from "@/src/lib/supabase/server";

type BlockFill  = { type: "fill";  question: string };
type BlockMulti = { type: "multi"; question: string; options: string[] };
type BlockMatch = { type: "match"; question: string; pairs: { left: string; right: string }[] };
type BlockOrder = { type: "order"; question: string; items: string[] };
type AnyBlock   = BlockFill | BlockMulti | BlockMatch | BlockOrder;

function isValidBlocks(obj: any): obj is { blocks: AnyBlock[] } {
  if (!obj || !Array.isArray(obj.blocks)) return false;
  for (const b of obj.blocks) {
    if (!b || typeof b.type !== "string") return false;
    if (typeof b.question !== "string" || b.question.length < 3) return false;
    if (b.type === "fill") continue;
    if (b.type === "multi" && Array.isArray((b as any).options) && (b as any).options.length >= 2) continue;
    if (b.type === "match" && Array.isArray((b as any).pairs) && (b as any).pairs.length >= 2) continue;
    if (b.type === "order" && Array.isArray((b as any).items) && (b as any).items.length >= 2) continue;
    return false;
  }
  return true;
}

async function callZhipu(topic: string) {
  const url   = process.env.GLM_API_URL!;
  const key   = process.env.GLM_API_KEY!;
  const model = process.env.GLM_MODEL || "glm-4-6";
  if (!url || !key) throw new Error("Missing GLM_API_URL or GLM_API_KEY");

  const system = [
    "You generate short formative quiz blocks for the given topic.",
    "Return ONLY JSON. No prose, no markdown. Schema exactly:",
    `{"blocks":[
      {"type":"fill","question":"string"},
      {"type":"multi","question":"string","options":["A","B","C","D"]},
      {"type":"match","question":"string","pairs":[{"left":"Term","right":"Definition"}]},
      {"type":"order","question":"string","items":["Step1","Step2"]}
    ]}`,
    "Generate 3–5 blocks. Each question <= 25 words."
  ].join("\\n");

  const body = {
    model,
    messages: [
      { role: "system", content: system },
      { role: "user", content: `Topic: ${topic}\\nCreate a varied set of blocks following the schema.` }
    ],
    temperature: 0.3,
    stream: false,
  };

  const doReq = async (headers: Record<string,string>) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type":"application/json", ...headers }, body: JSON.stringify(body) });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  };

  // Try Bearer then X-API-Key (Zhipu varies by account)
  let { ok, status, text } = await doReq({ Authorization: `Bearer ${key}` });
  if (!ok && status === 401) ({ ok, status, text } = await doReq({ "X-API-Key": key }));

  if (!ok) throw new Error(`GLM ${status}: ${text.slice(0,400)}`);

  let json: any;
  try { json = JSON.parse(text); } catch { throw new Error("GLM HTTP body is not JSON"); }

  const content: string =
    json?.choices?.[0]?.message?.content ??
    json?.output_text ?? "";

  if (!content) throw new Error("GLM response missing message.content");

  // Extract JSON from content
  let parsed: any;
  try { parsed = JSON.parse(content); }
  catch {
    const m = content.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("GLM content did not contain JSON");
    parsed = JSON.parse(m[0]);
  }

  if (!isValidBlocks(parsed)) throw new Error("GLM JSON failed validation");
  parsed.blocks = parsed.blocks.slice(0,5);
  return parsed;
}

export async function POST(req: Request) {
  try {
    const supabase = await createServerClient();  // ✅ await for Next 15 cookies
    const { classroomId, runId, topic } = await req.json();
    if (!classroomId || !runId || !topic) return NextResponse.json({ error:"Missing params" }, { status:400 });

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return NextResponse.json({ error:"Not authenticated" }, { status:401 });

    // own the classroom
    const { data: klass, error: cErr } = await supabase
      .from("classrooms").select("teacher_id").eq("id", classroomId).single();
    if (cErr || !klass) return NextResponse.json({ error:"Classroom not found" }, { status:404 });
    if (klass.teacher_id !== session.user.id) return NextResponse.json({ error:"Not owner" }, { status:403 });

    let payload = { blocks: [] as any[] };
    try {
      payload = await callZhipu(String(topic));
      console.log("GLM blocks generated:", payload.blocks.length);
    } catch (e:any) {
      console.error("GLM generate error:", e?.message || e);
    }

    const { error: upErr } = await supabase
      .from("run_questions")
      .update({ question_data: payload })
      .eq("run_id", runId);
    if (upErr) {
      console.error("run_questions update error:", upErr);
      return NextResponse.json({ error: upErr.message }, { status:500 });
    }

    return NextResponse.json({ success:true, blocks: payload.blocks });
  } catch (e:any) {
    console.error("Generate route error:", e);
    return NextResponse.json({ error: e?.message || "Unexpected error" }, { status:500 });
  }
}
