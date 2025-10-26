"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function StudentHistory() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { (async () => {
    const r = await fetch("/api/student/history");
    const j = await r.json();
    setItems(j.items ?? []);
  })(); }, []);

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">My Quiz History</h1>
        <Link href="/student" className="text-sm underline">Back to Dashboard</Link>
      </div>
      {items.length === 0 ? (
        <div>No quizzes yet.</div>
      ) : (
        <div className="space-y-3">
          {items.map((it) => {
            const stars = Math.round((it.total ? it.correct / it.total : 0) * 10);
            return (
              <div key={it.submissionId} className="rounded border p-4 flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-500">{it.classroomName}</div>
                  <div className="font-medium">{it.topic}</div>
                </div>
                <div className="text-right">
                  <div>⭐ {stars} / 10</div>
                  <div className="text-xs text-gray-500">{new Date(it.taken_at).toLocaleString()}</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
