// Guest/Player roles and multiplayer mode removed. Only Teacher/Student with solo learning remain.

"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import { useSession } from "@/src/lib/store";
import { ensureUser } from "@/src/lib/user";
import { saveToHistory } from "@/src/lib/history";

export default function SoloSummaryPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { session, attempts } = useSession();
  const [recs, setRecs] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const myAttempts = useMemo(
    () => attempts.filter((a) => a.sessionId === params.id),
    [attempts, params.id]
  );

  const total = myAttempts.length;
  const correct = myAttempts.filter((a) => a.correct).length;
  const totalTime = myAttempts.reduce((s, a) => s + (a.timeMs || 0), 0);
  const avgTime = total ? totalTime / total : 0;

  // find weakness by block type
  const missByType: Record<string, number> = {};
  myAttempts.forEach((a) => {
    // Find the block to get its type
    const block = session?.blocks.find(b => b.id === a.blockId);
    const blockType = block?.type;
    if (!a.correct && blockType) {
      missByType[blockType] = (missByType[blockType] || 0) + 1;
    }
  });
  const weakness =
    Object.entries(missByType).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

  const getRecs = async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: session?.topic ?? "General learning",
          weakness,
          profile: { accuracy: correct / (total || 1), avgTimeMs: avgTime },
        }),
      });
      const json = await r.json();
      setRecs(json.resources);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    const u = ensureUser();
    saveToHistory(u.id, {
      id: params.id,
      topic: session?.topic ?? "Session",
      mode: "solo",
      score: correct,
      total,
      totalTimeMs: totalTime,
      endedAt: Date.now(),
      summaryPath: `/summary/${params.id}`
    });
  }, [params.id, session?.topic, correct, total, totalTime]);

  if (!session) return null;

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{session.topic}</h2>
          <div className="rounded-xl border px-3 py-1 text-sm">
            Score: {correct} / {total}
          </div>
        </header>

        <p className="text-gray-600 text-sm">
          Total Attempts: {total} | Total Time: {(totalTime / 1000).toFixed(1)}s
        </p>

        <div className="space-y-2">
          {session.blocks.map((b, i) => {
            const blockAttempts = myAttempts.filter((a) => a.blockId === b.id);
            const correctOne = blockAttempts.find((a) => a.correct);
            const time =
              blockAttempts.reduce((s, a) => s + (a.timeMs || 0), 0) /
              (blockAttempts.length || 1);
            return (
              <div
                key={b.id}
                className="rounded-xl border p-3 flex justify-between items-center"
              >
                <div>
                  <p className="font-medium">
                    {i + 1}. {b.prompt}
                  </p>
                  <p className="text-sm text-gray-600">
                    {blockAttempts.length} attempt(s) | {(time / 1000).toFixed(1)}s
                  </p>
                </div>
                <span
                  className={`text-sm font-semibold ${
                    correctOne ? "text-purple-600" : "text-rose-500"
                  }`}
                >
                  {correctOne ? "✔ Correct" : "✘ Incorrect"}
                </span>
              </div>
            );
          })}
        </div>

        {/* --- Recommendations --- */}
        <div className="rounded-xl border p-4 space-y-3">
          <div className="flex justify-between items-center">
            <p className="font-medium">Recommended resources</p>
            <button
              onClick={getRecs}
              className="rounded-xl bg-black px-4 py-2 text-white disabled:opacity-50"
              disabled={loading}
            >
              {loading ? "Thinking..." : "Get AI suggestions"}
            </button>
          </div>

          {!recs && (
            <p className="text-sm text-gray-600">
              Click the button to get personalized learning suggestions.
            </p>
          )}
          {recs && (
            <ul className="space-y-2">
              {recs.map((r, i) => (
                <li key={i} className="rounded border p-3">
                  <div className="flex justify-between">
                    <span className="font-medium">{r.title}</span>
                    <span className="text-xs uppercase text-gray-500">
                      {r.type}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600">{r.why}</p>
                  <a href={r.url} target="_blank" className="text-sm underline">
                    Open
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => {
              const blob = new Blob([JSON.stringify(myAttempts, null, 2)], {
                type: "application/json",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `summary_${params.id}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="rounded-xl bg-black text-white px-4 py-2"
          >
            Export JSON
          </button>
          <button
            onClick={() => router.push("/")}
            className="rounded-xl border px-4 py-2"
          >
            Play Again
          </button>
        </div>
      </div>
    </main>
  );
}
