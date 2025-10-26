"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function SoloHistory() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const r = await fetch("/api/solo/history");
      const j = await r.json();
      setItems(j.items ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My Solo History</h1>
        <Link href="/student" className="text-sm underline">Back to Dashboard</Link>
      </div>

      {loading ? <div>Loading…</div> : items.length === 0 ? (
        <div>No solo quizzes yet.</div>
      ) : (
        <div className="space-y-3">
          {items.map((it: any) => {
            const stars = Math.round((it.total ? (it.correct/it.total) : 0) * 10);
            return (
              <Link key={it.sessionId} href={`/student/solo/history/${it.sessionId}`} className="block rounded border p-4 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="font-medium">{it.topic}</div>
                  <div className="text-right">
                    <div>⭐ {stars} / 10</div>
                    <div className="text-xs text-gray-500">{new Date(it.taken_at).toLocaleString()}</div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

