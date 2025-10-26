// lib/llm.ts
const BASE_URL = process.env.SILICONFLOW_BASE_URL ?? "https://api.siliconflow.com/v1";
const MODEL = process.env.SILICONFLOW_MODEL ?? "openai/gpt-oss-20b";

type ChatMsg = { role: "system"|"user"|"assistant"; content: string };

export async function chatText(messages: ChatMsg[]) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.SILICONFLOW_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: 0,         // stricter for structure
      max_tokens: 2048
      // (remove response_format; some backends ignore/mis-handle it)
    })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LLM error ${res.status}: ${text}`);
  }
  const json = await res.json();
  const raw = json.choices?.[0]?.message?.content ?? "";
  return raw;
}

export async function chatJSON(messages: ChatMsg[]) {
  const raw = await chatText(messages);
  try {
    return JSON.parse(raw);
  } catch {
    // codeblock?
    const block = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (block) return JSON.parse(block[1]);
    // last {...}
    const brace = raw.match(/\{[\s\S]*\}(\s*)$/);
    if (brace) return JSON.parse(brace[0]);
    throw new Error(`Failed to parse JSON from LLM. Raw:\n${raw}`);
  }
}

