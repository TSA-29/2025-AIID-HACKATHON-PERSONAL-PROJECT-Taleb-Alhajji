// Guest/Player roles and multiplayer mode removed. Only Teacher/Student with solo learning remain.

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getUser } from "@/src/lib/user";

export default function Home() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);
  const [topic, setTopic] = useState("");

  useEffect(() => {
    setMounted(true);
    const u = getUser();
    if (!u) { router.replace("/auth"); return; }
    // Only teachers get redirected away; students stay here
    if (u.role === "teacher") { router.replace("/teacher/dashboard"); return; }
    setUser({ name: u.name, role: u.role });
  }, [router]);

  if (!mounted || !user) return null;

  const startSolo = () => {
    if (!topic.trim()) return;
    router.push(`/session/${crypto.randomUUID()}?topic=${encodeURIComponent(topic)}&mode=solo&name=${encodeURIComponent(user.name)}`);
  };

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">AI Interactive Learning</h1>
          <p className="text-gray-600 mt-2">Enter a topic and let AI build your personalized lesson</p>
        </div>
        
        <div className="rounded-xl bg-white border shadow-sm p-6">
          <p className="text-sm text-gray-700 mb-4">
            Logged in as: <span className="font-semibold">{user.name}</span> ({user.role})
          </p>

          <div className="space-y-4">
            <input
              className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
              placeholder="Enter a topic (e.g., Photosynthesis, World War II)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-6">
              <h2 className="text-xl font-semibold mb-2 text-gray-900">Solo Learning</h2>
              <p className="text-sm text-gray-600 mb-4">
                Learn at your own pace with AI-generated questions tailored to your progress
              </p>
              <button
                onClick={startSolo}
                disabled={!topic.trim()}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed px-4 py-3 text-white font-semibold transition-colors"
              >
                Start Learning Session
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <a 
            href="/history" 
            className="rounded-xl border border-gray-300 bg-white hover:bg-gray-50 px-5 py-2.5 text-gray-700 font-medium transition-colors"
          >
            View History
          </a>
          <a 
            href="/logout" 
            className="rounded-xl border border-red-300 bg-white hover:bg-red-50 px-5 py-2.5 text-red-600 font-medium transition-colors"
          >
            Logout
          </a>
        </div>
      </div>
    </main>
  );
}
