import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const { quiz, userAnswers } = await req.json();
    if (!quiz || !Array.isArray(quiz.questions))
      throw new Error("Invalid quiz payload");
    if (!Array.isArray(userAnswers))
      throw new Error("Invalid answers payload");

    const results = quiz.questions.map((q: any) => {
      const ans = userAnswers.find((a: any) => a.id === q.id)?.answer ?? "";
      const is_correct =
        ans.toString().trim().toLowerCase() ===
        (q.answer_key ?? "").toString().trim().toLowerCase();
      return { id: q.id, question: q.question, correct_answer: q.answer_key, user_answer: ans, is_correct };
    });

    const score = results.filter(r => r.is_correct).length;
    return NextResponse.json({
      total: quiz.questions.length,
      correct: score,
      per_question: results,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? "unexpected_error" }, { status: 400 });
  }
}

