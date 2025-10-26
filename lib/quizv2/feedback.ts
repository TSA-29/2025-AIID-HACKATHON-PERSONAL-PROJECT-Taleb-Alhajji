import { chatJSON } from "./llm";

export async function makeFeedback(quiz: any, result: any) {
  const wrong = result.per_question.filter((r: any) => !r.is_correct);
  const prompt = `
Given this quiz topic and which questions were missed, return STRICT JSON with:
- strengths: 2-4 short phrases
- weaknesses: 2-4 short phrases
- tips: 3 short, actionable tips
- resources: exactly 3 items with { "title": string, "url": string } (credible, free)

quiz_topic: ${quiz.topic}
missed_questions: ${JSON.stringify(wrong, null, 2)}

schema:
{
  "strengths": ["..."],
  "weaknesses": ["..."],
  "tips": ["..."],
  "resources": [
    { "title": "…", "url": "https://…" },
    { "title": "…", "url": "https://…" },
    { "title": "…", "url": "https://…" }
  ]
}
Return ONLY JSON.
  `;

  try {
    const out = await chatJSON([
      { role: "system", content: "You are a concise learning coach. JSON only." },
      { role: "user", content: prompt }
    ]) as {
      strengths: string[];
      weaknesses: string[];
      tips: string[];
      resources: { title: string; url: string }[];
    };
    return out;
  } catch {
    return { strengths: [], weaknesses: [], tips: [], resources: [] };
  }
}

