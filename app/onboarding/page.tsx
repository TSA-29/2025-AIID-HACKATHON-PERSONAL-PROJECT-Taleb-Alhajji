// Guest/Player roles and multiplayer mode removed. Only Teacher/Student with solo learning remain.

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserRole, setUser, ensureUser } from "@/src/lib/user";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function Onboarding() {
  const router = useRouter();
  const existing = typeof window !== "undefined" ? ensureUser() : null;
  const [name, setName] = useState(existing?.name || "");
  const [role, setRole] = useState<UserRole>(existing?.role || "student");

  const save = () => {
    const n = name.trim() || "Student";
    setUser({ id: existing!.id, name: n, role });
    if (role === "teacher") {
      router.push("/teacher/dashboard");
    } else {
      router.push("/");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="w-full max-w-md space-y-5 rounded-2xl border bg-white shadow-lg p-6">
        <h1 className="text-2xl font-semibold">Welcome</h1>
        <input
          className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
          placeholder="Your display name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          {(["teacher","student"] as UserRole[]).map(r => (
            <button
              key={r}
              onClick={() => setRole(r)}
              className={`rounded-xl border px-4 py-3 font-medium transition-all ${role===r ? "border-blue-500 bg-blue-50 text-blue-700" : "border-gray-300 hover:border-gray-400"}`}
            >
              {r[0].toUpperCase()+r.slice(1)}
            </button>
          ))}
        </div>
        <button onClick={save} className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 font-semibold transition-colors">
          Save & Continue
        </button>
      </div>
    </main>
  );
}