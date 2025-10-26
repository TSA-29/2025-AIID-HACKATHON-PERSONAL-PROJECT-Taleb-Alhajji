import { z } from "zod";
import { chatJSON } from "./llm";

export type GenerateInput = {
  topic: string;
  count: number;
};

export type Question = {
  id: string;
  type: "multiple_choice" | "true_false" | "short_answer";
  difficulty: "easy" | "medium" | "hard";
  question: string;
  options?: string[];
  answer_key: string;
  keywords?: string[];
};

export type Quiz = {
  topic: string;
  questions: Question[];
};

const JSON_SCHEMA = `{
  "topic": string,
  "questions": [
    {
      "id": string,
      "type": "multiple_choice" | "true_false" | "short_answer",
      "difficulty": "easy" | "medium" | "hard",
      "question": string,
      "options"?: string[],      // required for multiple_choice, 4 distinct options
      "answer_key": string,      // MCQ: "A"|"B"|"C"|"D"; TF: "true"|"false"; short_answer: concise text
      "keywords"?: string[]      // 3–6 lowercased phrases (used only for fallback)
    }
  ]
}`;

const SYSTEM = (count: number) => `You are a tutor. Return ONE JSON OBJECT (no code fences, not an array).
Schema:
${JSON_SCHEMA}
Rules:
- Exactly ${count} questions.
- Mix difficulties roughly: 40% easy, 40% medium, 20% hard.
- Mix types: include all three types if possible; MCQs must have 4 options.
- Options must be plausible and not contain the correct letter tag inside the text.
- For MCQ, implicitly map options to A..D in given array order.
- Keep "answer_key" strict as specified above.
Return ONLY the JSON object.`;

function normalizeMCQ(q: any): { options: string[]; answer_key: string } {
  let options = Array.isArray(q?.options) ? q.options.map((o: any) => String(o)) : undefined;
  // ensure 4 options
  if (!options || options.length !== 4) {
    options = ["Option A", "Option B", "Option C", "Option D"];
  }
  let answer_key = String(q?.answer_key ?? "");
  // coerce to A-D
  const letters = ["A", "B", "C", "D"];
  if (!letters.includes(answer_key.toUpperCase())) answer_key = "A";
  answer_key = answer_key.toUpperCase();
  return { options, answer_key };
}

function normalizeTF(q: any): { answer_key: string } {
  let answer_key = String(q?.answer_key ?? "");
  const tf = answer_key.toLowerCase();
  answer_key = (tf === "true" || tf === "false") ? tf : "true";
  return { answer_key };
}

function normalize(data:any, topic: string): Quiz {
  const obj = Array.isArray(data) ? data[0] : data || {};
  const topicOut = String(obj.topic || topic);
  const qs = Array.isArray(obj.questions) ? obj.questions : [];
  const normalized = qs.map((q:any, i:number) => {
    const type = ["multiple_choice","true_false","short_answer"].includes(q?.type)
      ? q.type : "short_answer";
    const difficulty = ["easy","medium","hard"].includes(q?.difficulty)
      ? q.difficulty : "medium";
    const id = String(q?.id ?? `q${i+1}`);
    const question = String(q?.question ?? `Question ${i+1}?`);
    let options = Array.isArray(q?.options) ? q.options.map((o:any)=>String(o)) : undefined;
    if (type === "multiple_choice") {
      // ensure 4 options
      if (!options || options.length !== 4) {
        options = ["Option A","Option B","Option C","Option D"];
      }
    } else {
      options = undefined;
    }
    let answer_key = String(q?.answer_key ?? "");
    if (type === "multiple_choice") {
      // coerce to A-D
      const letters = ["A","B","C","D"];
      if (!letters.includes(answer_key.toUpperCase())) answer_key = "A";
      answer_key = answer_key.toUpperCase();
    }
    if (type === "true_false") {
      const tf = answer_key.toLowerCase();
      answer_key = (tf === "true" || tf === "false") ? tf : "true";
    }
    const keywords = Array.isArray(q?.keywords) ? q.keywords : undefined;
    return { id, type, difficulty, question, options, answer_key, keywords };
  });
  return { topic: topicOut, questions: normalized };
}

export async function generateQuizV2(input: GenerateInput): Promise<Quiz> {
  const { topic, count } = input;

  const sys = SYSTEM(count);
  const user = `Topic: ${topic}`;

  const raw = await chatJSON([
    { role: "system", content: sys },
    { role: "user", content: user },
  ]);

  const quiz = normalize(raw, topic);
  return quiz;
}
