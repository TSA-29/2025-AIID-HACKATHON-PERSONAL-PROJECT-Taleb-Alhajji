"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function SubmissionDetail() {
  const { submissionId } = useParams() as { submissionId: string };
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const r = await fetch(`/api/quiz/history/detail?submissionId=${submissionId}`);
      const j = await r.json();
      setItem(j.item ?? null);
      setLoading(false);
    })();
  }, [submissionId]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!item) return <div className="p-6">Not found.</div>;

  const { topic, quiz, result } = item;

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div>
        <div className="text-sm text-gray-500">{item.classroom_name ?? "Classroom"}</div>
        <h1 className="text-2xl font-semibold">{topic}</h1>
        <div className="text-sm text-gray-600">
          Score: {result.correct} / {result.total} · {new Date(item.taken_at).toLocaleString()}
        </div>
      </div>

      <div className="space-y-4">
        {quiz?.questions?.map((q: any, idx: number) => {
          const r = result.per_question.find((x: any) => x.id === q.id);
          const isCorrect = r?.is_correct;
          return (
            <div key={q.id} className="rounded border p-4">
              <div className="text-sm text-gray-500">Q{idx + 1} • {q.type} • {q.difficulty}</div>
              <div className="font-medium mb-2">{q.question}</div>

              {q.type === "multiple_choice" && (
                <ul className="list-disc ml-5">
                  {(q.options ?? []).map((opt: string, i: number) => {
                    const label = ["A","B","C","D"][i];
                    const isUser = r?.user_answer === label;
                    const isCorrectOpt = q.answer_key === label;
                    return (
                      <li key={i} className={`${isUser ? "font-semibold" : ""}`}>
                        {label}. {opt} {isCorrectOpt ? " (correct)" : ""} {isUser ? " ← your choice" : ""}
                      </li>
                    );
                  })}
                </ul>
              )}

              {q.type === "true_false" && (
                <div>Correct: {q.answer_key.toUpperCase()} · You: {String(r?.user_answer).toUpperCase()}</div>
              )}

              {q.type === "short_answer" && (
                <div>Correct: {q.answer_key} · You: {r?.user_answer || "—"}</div>
              )}

              <div className={`mt-2 text-sm ${isCorrect ? "text-green-600" : "text-red-600"}`}>
                {isCorrect ? "Correct" : "Incorrect"}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

