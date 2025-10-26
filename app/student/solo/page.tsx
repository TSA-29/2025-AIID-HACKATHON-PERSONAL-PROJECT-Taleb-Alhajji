"use client";
import { useState } from "react";
import Link from "next/link";
import dynamicImport from "next/dynamic";
import QuizV2Result from "@/components/quiz/QuizV2Result";

const QuizV2Display = dynamicImport(() => import("@/components/quiz/QuizV2Display"), { ssr: false });

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function SoloPage() {
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<any>(null);
  const [result, setResult] = useState<any>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  async function start() {
    setLoading(true);
    try {
      const r = await fetch("/api/solo/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), count }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || "start failed");
      setSessionId(j.sessionId);
      setQuiz(j.quiz);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  async function submit(answers: { id: string; answer: string }[]) {
    if (!sessionId) return;
    const r = await fetch("/api/solo/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, answers }),
    });
    const j = await r.json();
    if (!r.ok) return alert(j?.error || "submit failed");
    setResult(j.result);
    setFeedback(j.feedback);
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Solo Learning</h1>
        <Link href="/student" className="text-sm underline">Back to Dashboard</Link>
      </div>

      {!quiz ? (
        <div className="space-y-3 rounded border p-4">
          <label className="text-sm">Topic</label>
          <input
            className="w-full border rounded p-2"
            placeholder="Photosynthesis, World War II, ..."
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          />
          <div className="flex items-center gap-3">
            <label className="text-sm"># of questions</label>
            <input
              type="number" min={1} max={12}
              className="w-24 border rounded p-2"
              value={count}
              onChange={(e) => setCount(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
            />
          </div>
          <button
            onClick={start}
            disabled={loading || topic.trim().length < 2}
            className="px-4 py-2 rounded bg-indigo-600 text-white disabled:opacity-60"
          >
            {loading ? "Starting..." : "Start Learning Session"}
          </button>
          <div>
            <Link href="/student/solo/history" className="text-sm underline">View History</Link>
          </div>
        </div>
      ) : (
        <>
          <QuizV2Display quiz={quiz} onSubmit={submit} />
          {result && (
            <QuizV2Result total={result.total} correct={result.correct} per_question={result.per_question} feedback={feedback} />
          )}
          <div className="flex gap-3">
            <button
              onClick={() => { setQuiz(null); setSessionId(null); setResult(null); setFeedback(null); }}
              className="px-3 py-2 rounded border"
            >
              New Quiz
            </button>
            <Link href="/student/solo/history" className="px-3 py-2 rounded border">View History</Link>
            <Link href="/student" className="px-3 py-2 rounded border">Back to Dashboard</Link>
          </div>
        </>
      )}
    </div>
  );
}

