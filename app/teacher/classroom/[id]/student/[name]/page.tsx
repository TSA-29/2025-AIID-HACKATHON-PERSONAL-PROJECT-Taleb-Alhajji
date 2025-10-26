"use client";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { loadStudentAttempts, computeStudentStats } from "@/src/lib/classStats";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

type Rec = { title: string; url: string; why: string; type: "video" | "article" | "exercise" };

export default function StudentDetail() {
  const params = useParams<{ id: string; name: string }>();
  const [mounted, setMounted] = useState(false);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [recs, setRecs] = useState<Rec[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
    setAttempts(loadStudentAttempts(params.id, decodeURIComponent(params.name)));
  }, [params.id, params.name]);
  
  const stats = useMemo(() => computeStudentStats(attempts as any), [attempts]);

  if (!mounted) return null;

  const getRecs = async () => {
    setLoading(true);
    try {
      const metaRaw = localStorage.getItem(`classroom-${params.id}`);
      const meta = metaRaw ? JSON.parse(metaRaw) : { topic: `Class ${params.id}` };
      const r = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: meta.topic,
          weakness: stats.weakness,
          profile: {
            accuracy: stats.accuracy,
            avgTimeMs: stats.avgTime,
          },
        }),
      });
      const json = await r.json();
      setRecs(json.resources as Rec[]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold">
          {decodeURIComponent(params.name)} — {params.id}
        </h1>
        <div className="rounded-xl border p-4">
          <p className="text-sm text-gray-700">
            Score: {stats.score.toFixed(1)} | Accuracy: {(stats.accuracy * 100).toFixed(0)}% | Avg time:{" "}
            {(stats.avgTime / 1000).toFixed(1)}s | Needs work: <b>{stats.weakness}</b>
          </p>
        </div>

        <div className="rounded-xl border p-4">
          <p className="font-medium mb-2">Attempts</p>
          <ul className="space-y-1 text-sm">
            {attempts.map((a: any, i: number) => (
              <li key={i} className="flex justify-between rounded border p-2">
                <span>{a.blockType}</span>
                <span>{a.correct ? "✔" : "✘"} | {a.hintUsed ? "hint" : "no hint"} | {(a.timeMs/1000).toFixed(1)}s</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-medium">Recommended resources</p>
            <button
              onClick={getRecs}
              className="rounded-xl bg-black px-4 py-2 text-white disabled:opacity-50"
              disabled={loading}
            >
              {loading ? "Thinking..." : "Get AI suggestions"}
            </button>
          </div>

          {!recs && <p className="text-sm text-gray-600">Click the button to generate suggestions.</p>}
          {recs && (
            <ul className="space-y-2">
              {recs.map((r, i) => (
                <li key={i} className="rounded border p-3">
                  <div className="flex justify-between">
                    <span className="font-medium">{r.title}</span>
                    <span className="text-xs uppercase text-gray-500">{r.type}</span>
                  </div>
                  <p className="text-sm text-gray-600">{r.why}</p>
                  <a href={r.url} target="_blank" className="text-sm underline">Open</a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}