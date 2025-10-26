"use client";
/**
 * Join Classroom Page - Students join via join code
 * 
 * Students can:
 * - Enter a classroom join code
 * - Join the classroom (creates membership record in Supabase)
 * - Redirect to their classroom page
 * 
 * Note: This replaces the previous localStorage-based system with Supabase.
 * No more Player/Guest or multiplayer - only authenticated students can join classrooms.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";

// Force dynamic rendering to avoid build-time prerendering issues with Supabase
export const dynamic = 'force-dynamic';

export default function JoinPage() {
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const joinClass = async () => {
    const joinCode = code.trim().toUpperCase();
    
    if (!joinCode) {
      setError("Please enter a join code");
      return;
    }
    
    if (joining) return; // debounce
    
    setJoining(true);
    setError(null);

    try {
      const supabase = createClient();

      // Get session; if none → redirect /auth
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/auth");
        return;
      }

      // Call the RPC to join classroom
      const { data, error } = await supabase.rpc('join_classroom', { p_join_code: joinCode });

      // Handle errors
      if (error) {
        if (error.message?.includes('INVALID_JOIN_CODE')) {
          setError('Invalid join code. Please check and try again.');
        } else {
          setError(error.message || 'Could not join classroom.');
          console.error('Join error:', error);
        }
        setJoining(false);
        return;
      }

      // On success, redirect to classroom
      const klass = data?.[0];
      if (!klass) {
        setError('Could not join classroom.');
        setJoining(false);
        return;
      }

      router.replace(`/student/classroom/${klass.id}`);
    } catch (err) {
      console.error('Error:', err);
      setError('An error occurred. Please try again.');
      setJoining(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-green-50 to-blue-50">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Join Classroom</h1>
          <p className="text-gray-600 mt-2">Enter your teacher's classroom code</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-lg space-y-4">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Classroom Code
            </label>
            <input
              className="w-full rounded-xl border border-gray-300 px-4 py-3 font-mono text-lg text-center uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="ABC123"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && joinClass()}
              disabled={joining}
              maxLength={8}
            />
          </div>

          <button
            onClick={joinClass}
            disabled={joining || !code.trim()}
            className="w-full rounded-xl bg-blue-600 px-4 py-3 text-white font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {joining ? "Joining..." : "Join Classroom"}
          </button>

          <div className="text-center pt-2">
            <a
              href="/student"
              className="text-sm text-gray-600 hover:text-gray-900 transition-colors"
            >
              ← Back to Dashboard
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}