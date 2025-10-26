import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateQuizV2 } from "@/lib/quizv2/generate";

export const runtime = "edge"; // optional; remove if you're not using edge

const GenerateInputSchema = z.object({
  topic: z.string().min(1),
  count: z.number().int().min(1).max(20),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { topic, count } = GenerateInputSchema.parse(body);
    const quiz = await generateQuizV2({ topic, count });
    return NextResponse.json(quiz);
  } catch (e: any) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: e.flatten() }, { status: 400 });
    }
    return NextResponse.json({ error: e?.message ?? "unexpected_error" }, { status: 500 });
  }
}

