"use client";
/**
 * Teacher Classroom Detail Page - View classroom and student roster
 * 
 * Teachers can:
 * - View classroom name and join code
 * - See list of enrolled students
 * - Copy join code for sharing
 * - View individual student details (if analytics are available)
 * 
 * Note: Updated to use Supabase instead of localStorage.
 * This page shows the teacher-created learning environment with enrolled students.
 */
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient, getProfile } from "@/src/lib/supabase/client";
import { supabase } from "@/lib/supabase/browser";
import type { Classroom } from "@/src/lib/supabase/types";
import TeacherGate from "@/src/components/TeacherGate";
import StudentResultsView from "@/components/teacher/StudentResultsView";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

interface StudentMember {
  student_id: string;
  display_name: string | null;
  email: string | null;
  joined_at: string;
}

export default function ClassroomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [members, setMembers] = useState<StudentMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  
  // Start Session state
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [lastRunId, setLastRunId] = useState<string | null>(null);
  const [startingSession, setStartingSession] = useState(false);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [endingSession, setEndingSession] = useState(false);

  useEffect(() => {
    loadClassroom();
  }, [params.id]);

  // Fetch once + subscribe to quiz changes (replaces polling)
  useEffect(() => {
    const runId = activeRunId;
    if (!runId) return;

    const supabase = createClient();

    // 1) Initial fetch - get existing quiz for this run
    (async () => {
      const { data, error } = await supabase
        .from("run_questions")
        .select("question_data")
        .eq("run_id", runId)
        .maybeSingle();

      if (!error && data?.question_data) {
        const blocks = data.question_data?.blocks || data.question_data?.questions || [];
        if (blocks.length > 0) {
          setIsReady(true);
          setIsGenerating(false);
        }
      }
    })();

    // 2) Realtime updates - listen for quiz generation/updates
    const channel = supabase
      .channel(`rq:${runId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "run_questions",
        filter: `run_id=eq.${runId}`,
      }, (payload: any) => {
        const q = (payload.new as any)?.question_data;
        const blocks = q?.blocks || q?.questions || [];
        if (blocks.length > 0) {
          setIsReady(true);
          setIsGenerating(false);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeRunId]);

  const loadClassroom = async () => {
    try {
      const profile = await getProfile();
      if (!profile || profile.role !== 'teacher') {
        router.replace("/auth");
        return;
      }

      const supabase = createClient();

      // Fetch classroom details
      const { data: classroomData, error: classroomError } = await supabase
        .from('classrooms')
        .select('*')
        .eq('id', params.id)
        .eq('teacher_id', profile.id)
        .single();

      if (classroomError || !classroomData) {
        setError("Classroom not found or you don't have access");
        setLoading(false);
        return;
      }

      setClassroom(classroomData);
      
      // Set topic to classroom name by default
      setTopic(classroomData.name);

      // Fetch classroom members using RPC
      const { data: members, error: mmErr } = await supabase
        .rpc('get_classroom_members', { p_classroom_id: params.id });

      if (mmErr) {
        console.error('Members RPC error:', {
          message: mmErr.message, details: mmErr.details, hint: mmErr.hint, code: mmErr.code,
        });
        setError(mmErr.message || 'Failed to load members');
        return;
      }

      setMembers(members ?? []);
      
      // Check for active runs
      const { data: activeRuns, error: runsErr } = await supabase
        .from('classroom_runs')
        .select('id')
        .eq('classroom_id', params.id)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .limit(1);
      
      if (!runsErr && activeRuns && activeRuns.length > 0) {
        setActiveRunId(activeRuns[0].id);
        setLastRunId(activeRuns[0].id);
        // Real-time subscription will check if questions are ready
      } else {
        // No active run, but check for the most recent run (ended)
        const { data: lastRuns } = await supabase
          .from('classroom_runs')
          .select('id')
          .eq('classroom_id', params.id)
          .order('created_at', { ascending: false })
          .limit(1);
        
        if (lastRuns && lastRuns.length > 0) {
          setLastRunId(lastRuns[0].id);
        }
      }
    } catch (err: any) {
      console.error('Error:', {
        message: err?.message,
        details: err?.details,
        hint: err?.hint,
        code: err?.code,
        full: err,
      });
      setError(err?.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const copyJoinCode = () => {
    if (classroom) {
      navigator.clipboard.writeText(classroom.join_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleStartSession = async () => {
    setSessionError(null);
    setStartingSession(true);
    
    try {
      const topicToUse = topic.trim();
      if (!topicToUse) {
        setSessionError('Please enter a topic');
        setStartingSession(false);
        return;
      }

      const res = await fetch('/api/runs/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ classroomId: params.id, topic: topicToUse, count })
      });

      const json = await res.json();
      
      if (!res.ok) {
        setSessionError(json.error || 'Failed to start session');
        setStartingSession(false);
        return;
      }

      setActiveRunId(json.runId);
      setLastRunId(json.runId);
      setSessionError(null);
      setIsGenerating(true);
      setIsReady(false);
      
      // Real-time subscription will notify when questions are ready
    } catch (e: any) {
      setSessionError(e?.message || 'Unexpected error');
    } finally {
      setStartingSession(false);
    }
  };

  const handleEnd = async () => {
    if (!activeRunId) return;
    if (!confirm("End this session for all students?")) return;
    
    setEndingSession(true);
    setSessionError(null);
    
    try {
      const res = await fetch("/api/runs/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: activeRunId }),
      });
      
      const json = await res.json();
      
      if (!res.ok) {
        setSessionError(json.error || "Failed to end session");
        setEndingSession(false);
        return;
      }
      
      // Clear the active session state, but keep lastRunId so submissions remain visible
      setLastRunId(activeRunId); // Preserve the run ID
      setActiveRunId(null);
      setIsReady(false);
      setIsGenerating(false);
      setSessionError(null);
    } catch (e: any) {
      setSessionError(e?.message || "Failed to end session");
    } finally {
      setEndingSession(false);
    }
  };


  if (loading) {
    return (
      <TeacherGate>
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading classroom...</p>
          </div>
        </main>
      </TeacherGate>
    );
  }

  if (error || !classroom) {
    return (
      <TeacherGate>
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <div className="text-red-600 text-lg">⚠️ {error || "Classroom not found"}</div>
            <a
              href="/teacher/dashboard"
              className="inline-block rounded-xl bg-blue-600 px-6 py-2 text-white hover:bg-blue-700 transition-colors"
            >
              Back to Dashboard
            </a>
          </div>
        </main>
      </TeacherGate>
    );
  }

  return (
    <TeacherGate>
      <main className="min-h-screen p-6 bg-gradient-to-br from-purple-50 to-blue-50">
        <div className="mx-auto max-w-4xl space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{classroom.name}</h1>
              <p className="text-gray-600 mt-1">
                Created {new Date(classroom.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/teacher/dashboard"
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 hover:bg-gray-50 transition-colors"
              >
                Dashboard
              </a>
              <a
                href="/logout"
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 hover:bg-gray-50 transition-colors"
              >
                Logout
              </a>
            </div>
          </div>

          {/* Join Code Card */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold mb-3">Join Code</h2>
            <div className="flex items-center gap-4">
              <div className="flex-1 bg-blue-50 rounded-xl p-4 text-center">
                <div className="text-3xl font-mono font-bold text-blue-600">
                  {classroom.join_code}
                </div>
              </div>
              <button
                onClick={copyJoinCode}
                className="rounded-xl bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 transition-colors"
              >
                {copiedCode ? '✓ Copied!' : 'Copy Code'}
              </button>
            </div>
            <p className="text-sm text-gray-600 mt-3">
              Share this code with students so they can join your classroom
            </p>
          </div>

          {/* Start Session Card */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold mb-3">Session Management</h2>
            
            {activeRunId ? (
              <div className={`rounded-xl p-4 border ${
                isReady 
                  ? 'bg-green-50 border-green-200' 
                  : 'bg-yellow-50 border-yellow-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {isGenerating ? (
                        <>
                          <span className="text-yellow-700 font-semibold">⏳ Generating Quiz...</span>
                          <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-1 rounded-full animate-pulse">
                            In Progress
                          </span>
                        </>
                      ) : isReady ? (
                        <>
                          <span className="text-green-600 font-semibold">✓ Session Ready</span>
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            Active
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-green-600 font-semibold">✓ Active Session</span>
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            Running
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-sm text-gray-600 mt-1">
                      Run ID: {activeRunId}
                    </div>
                    {isGenerating && (
                      <div className="text-sm text-yellow-700 mt-2">
                        Please wait while AI generates interactive questions for this session...
                      </div>
                    )}
                    {isReady && (
                      <div className="text-sm text-green-700 mt-2">
                        Questions are ready! Students can now join and participate.
                      </div>
                    )}
                  </div>
                  <button
                    onClick={handleEnd}
                    disabled={endingSession}
                    className="ml-4 rounded-xl bg-red-600 px-6 py-3 text-white font-semibold hover:bg-red-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {endingSession ? 'Ending...' : 'End Session'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="topic" className="block text-sm font-medium text-gray-700 mb-2">
                    Session Topic
                  </label>
                  <input
                    type="text"
                    id="topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Enter session topic..."
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={startingSession}
                  />
                </div>
                
                <div>
                  <label htmlFor="count" className="block text-sm font-medium text-gray-700 mb-2">
                    # of questions
                  </label>
                  <input
                    type="number"
                    id="count"
                    min={1}
                    max={12}
                    value={count}
                    onChange={(e) => setCount(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                    className="w-28 rounded-xl border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={startingSession}
                  />
                </div>
                
                {sessionError && (
                  <div className="text-sm text-red-600 bg-red-50 rounded-lg p-3">
                    ⚠️ {sessionError}
                  </div>
                )}
                
                <button
                  onClick={handleStartSession}
                  disabled={startingSession || !topic.trim()}
                  className="w-full rounded-xl bg-blue-600 px-6 py-3 text-white font-semibold hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {startingSession ? 'Starting...' : 'Start Session'}
                </button>
                
                <p className="text-sm text-gray-600">
                  Start a new teaching session for this classroom. Students will be able to join and participate.
                </p>
              </div>
            )}
          </div>

          {/* Student Results View */}
          {lastRunId && (
            <StudentResultsView
              runId={lastRunId}
              isActive={activeRunId !== null}
            />
          )}

          {/* Students List */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Students ({members.length})</h2>
            </div>
            
            {members.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">No students yet.</p>
                <p className="text-sm text-gray-400 mt-2">
                  Share the join code above with your students
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {members.map((m) => (
                  <li key={m.student_id}>
                    <div className="font-medium text-gray-900">
                      {m.display_name?.trim() ? m.display_name : m.email || 'Unknown Student'}
                    </div>
                    <div className="text-sm text-gray-600">
                      Joined {new Date(m.joined_at).toLocaleDateString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Info Card */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
            <h3 className="font-semibold text-blue-900 mb-2">📚 About This Classroom</h3>
            <p className="text-sm text-blue-800">
              This is a teacher-created learning environment. Students can join using the join code,
              access solo learning sessions, and track their progress. Future enhancements will include
              session tracking, progress analytics, and more!
            </p>
          </div>
        </div>
      </main>
    </TeacherGate>
  );
}