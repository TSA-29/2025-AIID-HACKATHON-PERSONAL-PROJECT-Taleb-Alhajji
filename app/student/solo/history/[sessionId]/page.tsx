"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function SoloSessionDetail() {
  const { sessionId } = useParams() as { sessionId: string };
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const r = await fetch(`/api/solo/history/detail?sessionId=${sessionId}`);
      const j = await r.json();
      setItem(j.item ?? null);
      setLoading(false);
    })();
  }, [sessionId]);

  if (loading) return <div className="p-6">Loading…</div>;
  if (!item) return <div className="p-6">Not found.</div>;

  const { topic, quiz, result, feedback } = item;

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{topic}</h1>
          <div className="text-sm text-gray-600">
            Score: {result?.correct ?? 0} / {result?.total ?? 0} · {new Date(item.created_at).toLocaleString()}
          </div>
        </div>
        <Link href="/student/solo/history" className="text-sm underline">Back to History</Link>
      </div>

      {/* Overall feedback */}
      {feedback && (
        <div className="rounded border p-4 space-y-2 bg-blue-50">
          <div className="font-semibold">Personalized Feedback</div>

          {!!feedback.strengths?.length && (
            <div>
              <div className="text-sm font-medium">Strengths</div>
              <ul className="list-disc ml-5">
                {feedback.strengths.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {!!feedback.weaknesses?.length && (
            <div>
              <div className="text-sm font-medium">Weaknesses</div>
              <ul className="list-disc ml-5">
                {feedback.weaknesses.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {!!feedback.tips?.length && (
            <div>
              <div className="text-sm font-medium">Tips</div>
              <ul className="list-disc ml-5">
                {feedback.tips.map((s: string, i: number) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {!!feedback.resources?.length && (
            <div>
              <div className="text-sm font-medium">Suggested Resources</div>
              <ul className="list-disc ml-5">
                {feedback.resources.map((r: any, i: number) => (
                  <li key={i}>
                    <a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Question details */}
      <div className="space-y-4">
        {quiz?.questions?.map((q: any, idx: number) => {
          const r = result?.per_question?.find((x: any) => x.id === q.id);
          const isCorrect = r?.is_correct ?? false;
          
          return (
            <div key={q.id} className="rounded border p-4">
              <div className="text-sm text-gray-500">Q{idx + 1} • {q.type} • {q.difficulty}</div>
              <div className="font-medium mb-2">{q.question}</div>

              {/* Multiple Choice */}
              {q.type === "multiple_choice" && (
                <ul className="list-disc ml-5 space-y-1">
                  {(q.options ?? []).map((opt: string, i: number) => {
                    const label = ["A","B","C","D"][i];
                    const isUser = r?.user_answer === label;
                    const isCorrectOpt = q.answer_key === label;
                    return (
                      <li key={i} className={`${isUser ? "font-semibold" : ""}`}>
                        {label}. {opt} 
                        {isCorrectOpt && <span className="text-green-600"> ✓ (correct)</span>}
                        {isUser && <span className="text-blue-600"> ← your choice</span>}
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Fill in the Blank */}
              {q.type === "fill_blank" && (
                <div className="space-y-1">
                  <div>Correct: <span className="font-semibold">{q.answer_key}</span></div>
                  <div>You: <span className="font-semibold">{r?.user_answer || "—"}</span></div>
                </div>
              )}

              {/* Ordering */}
              {q.type === "ordering" && (
                <div className="space-y-2">
                  <div>
                    <div className="text-sm text-gray-600">Correct order:</div>
                    <ol className="list-decimal ml-5">
                      {(q.answer_key ?? []).map((item: string, i: number) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600">Your order:</div>
                    <ol className="list-decimal ml-5">
                      {(r?.user_answer ?? []).map((item: string, i: number) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}

              {/* True/False */}
              {q.type === "true_false" && (
                <div>
                  Correct: <span className="font-semibold">{String(q.answer_key).toUpperCase()}</span> · 
                  You: <span className="font-semibold">{String(r?.user_answer).toUpperCase()}</span>
                </div>
              )}

              {/* Short Answer */}
              {q.type === "short_answer" && (
                <div className="space-y-1">
                  <div>Correct: <span className="font-semibold">{q.answer_key}</span></div>
                  <div>You: <span className="font-semibold">{r?.user_answer || "—"}</span></div>
                </div>
              )}

              {/* Result indicator */}
              <div className={`mt-3 text-sm font-semibold ${isCorrect ? "text-green-600" : "text-red-600"}`}>
                {isCorrect ? "✓ Correct" : "✗ Incorrect"}
              </div>
            </div>
          );
        })}
      </div>

      {/* Navigation buttons */}
      <div className="flex gap-3">
        <Link href="/student/solo/history" className="px-4 py-2 rounded border hover:bg-gray-50">
          Back to History
        </Link>
        <Link href="/student/solo" className="px-4 py-2 rounded border hover:bg-gray-50">
          New Solo Quiz
        </Link>
        <Link href="/student" className="px-4 py-2 rounded border hover:bg-gray-50">
          Dashboard
        </Link>
      </div>
    </div>
  );
}

