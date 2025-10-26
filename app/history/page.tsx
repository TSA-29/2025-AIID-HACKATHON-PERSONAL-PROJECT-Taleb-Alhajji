"use client";
import { useEffect, useState } from "react";
import { loadHistory } from "@/src/lib/history";
import { ensureUser } from "@/src/lib/user";

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const [list, setList] = useState<any[]>([]);
  
  useEffect(() => {
    setMounted(true);
    const u = ensureUser();
    setList(loadHistory(u.id));
  }, []);
  
  if (!mounted) return null;
  return (
    <main className="min-h-screen p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <h1 className="text-2xl font-semibold">Your Sessions</h1>
        {list.length === 0 && <p className="text-gray-600">No saved sessions yet.</p>}
        <ul className="space-y-2">
          {list.map((s) => (
            <li key={s.id} className="flex items-center justify-between rounded-xl border p-3">
              <div>
                <div className="font-medium">{s.topic} — {s.mode}</div>
                <div className="text-sm text-gray-600">
                  Score {s.score}/{s.total} · {(s.totalTimeMs/1000).toFixed(1)}s · {new Date(s.endedAt).toLocaleString()}
                </div>
              </div>
              <a href={s.summaryPath} className="rounded-xl border px-3 py-1">Open</a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}