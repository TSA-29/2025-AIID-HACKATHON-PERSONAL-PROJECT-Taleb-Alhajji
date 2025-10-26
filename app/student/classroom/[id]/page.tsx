"use client";
/**
 * Student Classroom View - Display classroom details
 * 
 * Students can:
 * - View classroom name and teacher info
 * - See member count
 * - Navigate back to their dashboard
 * 
 * Note: This is part of the teacher-created learning environment vision.
 * Future enhancements could include session history, progress tracking, etc.
 */
import React, { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamicImport from "next/dynamic";
import { createClient, getProfile, type Profile } from "@/src/lib/supabase/client";
import type { Classroom } from "@/src/lib/supabase/types";
import StudentGate from "@/src/components/StudentGate";
import { supabase } from "@/lib/supabase/browser";

const QuizV2Display = dynamicImport(() => import("@/components/quiz/QuizV2Display"), { ssr: false });
const QuizV2Result = dynamicImport(() => import("@/components/quiz/QuizV2Result"), { ssr: false });

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

// Answer types
type FillAns  = { type: "fill";  text: string };
type MultiAns = { type: "multi"; choice: number | null };
type OrderAns = { type: "order"; items: string[] };
type MatchAns = { type: "match"; pairs: { left: string; right: string }[] };
type AnyAns   = FillAns | MultiAns | OrderAns | MatchAns;

// Block types
type FillBlock  = { type: "fill";  question: string };
type MultiBlock = { type: "multi"; question: string; options: string[] };
type OrderBlock = { type: "order"; question: string; items: string[] };
type MatchBlock = { type: "match"; question: string; pairs: { left: string; right: string }[] };
type AnyBlock   = FillBlock | MultiBlock | OrderBlock | MatchBlock;

interface ClassroomWithTeacher extends Classroom {
  teacher: Profile;
}

export default function StudentClassroomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [classroom, setClassroom] = useState<ClassroomWithTeacher | null>(null);
  const [memberCount, setMemberCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionData, setSessionData] = useState<any>(null);
  const [sessionError, setSessionError] = useState("");
  const [showQuiz, setShowQuiz] = useState(false);
  const [info, setInfo] = useState("");

  // --- Quiz submission states ---
  const [answers, setAnswers] = useState<AnyAns[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [questions, setQuestions] = useState<any>(null);
  
  // NEW: local quiz state fed by run_questions
  const [v2Quiz, setV2Quiz] = useState<any>(null);
  const [v2Result, setV2Result] = useState<any>(null);
  const [v2Feedback, setV2Feedback] = useState<any>(null);

  // Extract blocks from sessionData
  const blocks = useMemo(() => sessionData?.blocks || [], [sessionData?.blocks]);
  const activeRunId = sessionData?.runId;

  // Initialize answers when blocks change
  useEffect(() => {
    if (!blocks || blocks.length === 0) { setAnswers([]); return; }
    const init: AnyAns[] = blocks.map((b: AnyBlock) => {
      switch (b.type) {
        case "fill":  return { type: "fill",  text: "" };
        case "multi": return { type: "multi", choice: null };
        case "order": return { type: "order", items: [...(b as OrderBlock).items] };
        case "match": return { type: "match", pairs: [...(b as MatchBlock).pairs] };
        default:      return { type: "fill", text: "" };
      }
    });
    setAnswers(init);
  }, [JSON.stringify(blocks)]);

  // Helper mutators for each block type
  function setFill(i: number, text: string) {
    setAnswers(prev => {
      const next = [...prev];
      next[i] = { type: "fill", text };
      return next;
    });
  }

  function setMulti(i: number, choice: number) {
    setAnswers(prev => {
      const next = [...prev];
      next[i] = { type: "multi", choice };
      return next;
    });
  }

  function moveOrder(i: number, idx: number, dir: -1 | 1) {
    setAnswers(prev => {
      const next = [...prev];
      const a = next[i] as OrderAns;
      const items = [...a.items];
      const j = idx + dir;
      if (j < 0 || j >= items.length) return prev;
      [items[idx], items[j]] = [items[j], items[idx]];
      next[i] = { type: "order", items };
      return next;
    });
  }

  // Handles final submission to the backend
  async function handleSubmit() {
    if (!activeRunId) return;
    setSubmitting(true);
    setSubmitMsg(null);
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId: activeRunId,
          classroomId: params.id,
          answers,
        }),
      });
      
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt);
      }
      
      const data = await res.json();
      setSubmitMsg("Answers submitted! See your results below.");
      
      // Update sessionData with the score results
      if (data.result) {
        setSessionData((prev: any) => ({
          ...prev,
          summary: data.result
        }));
      }
    } catch (e: any) {
      setSubmitMsg(e.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function refreshActive() {
    try {
      const res = await fetch("/api/runs/getActive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classroomId: params.id }),
      });
      const json = await res.json();
      if (res.ok) {
        setSessionData(json);
      }
    } catch (e: any) {
      setSessionError(e.message);
    }
  }

  useEffect(() => {
    loadClassroom();
  }, [params.id]);

  // Realtime subscription for classroom_runs updates (status change) + polling
  useEffect(() => {
    const supabase = createClient();

    // Initial fetch so the page reflects current state
    refreshActive();

    // Realtime: watch updates to classroom_runs for this classroom
    const channel = supabase
      .channel(`runs:${params.id}`)
      .on(
        "postgres_changes",
        {
        event: "UPDATE",
        schema: "public",
        table: "classroom_runs",
        filter: `classroom_id=eq.${params.id}`,
      },
      (payload: any) => {
        const row = payload.new as { status?: string };
          if (row?.status === "ended") {
            setSessionData({ active: false });
            setShowQuiz(false);
            setInfo("The session has ended.");
          } else if (row?.status === "active") {
            setInfo("A new session has started!");
            // Pull topic + blocks for the new run
            refreshActive();
          }
        }
      )
      .subscribe();

    // Fallback poll every 8s (covers brief network hiccups)
    const poll = setInterval(refreshActive, 8000);

    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [params.id]);

  // Fetch once + subscribe to quiz changes
  useEffect(() => {
    const runId = sessionData?.runId;
    if (!runId) return;

    const supabase = createClient();

    // 1) Initial fetch - get existing quiz for this run
    (async () => {
      const { data, error } = await supabase
        .from("run_questions")
        .select("question_data")
        .eq("run_id", runId)
        .maybeSingle();

      if (!error && data?.question_data?.questions) {
        setV2Quiz(data.question_data);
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
        if (q?.questions) setV2Quiz(q);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionData?.runId]);

  // Fetch student's last submission for this run (persists even after session ends)
  useEffect(() => {
    const runId = sessionData?.runId;
    if (!runId) return;

    (async () => {
      const r = await fetch(`/api/quiz/mysubmission?runId=${runId}`);
      const { submission } = await r.json();
      if (submission?.result) setV2Result(submission.result);
    })();
  }, [sessionData?.runId]);

  const loadClassroom = async () => {
    try {
      const profile = await getProfile();
      if (!profile) {
        router.replace("/auth");
        return;
      }

      const supabase = createClient();

      // Verify student is a member of this classroom
      const { data: membership, error: memberError } = await supabase
        .from('classroom_members')
        .select('*')
        .eq('classroom_id', params.id)
        .eq('student_id', profile.id)
        .single();

      if (memberError || !membership) {
        setError("You are not a member of this classroom");
        setLoading(false);
        return;
      }

      // Fetch classroom details with teacher info
      const { data: classroomData, error: classroomError } = await supabase
        .from('classrooms')
        .select(`
          *,
          teacher:teacher_id (
            id,
            role,
            display_name,
            created_at
          )
        `)
        .eq('id', params.id)
        .single();

      if (classroomError || !classroomData) {
        setError("Failed to load classroom");
        setLoading(false);
        return;
      }

      // Fetch member count
      const { count, error: countError } = await supabase
        .from('classroom_members')
        .select('*', { count: 'exact', head: true })
        .eq('classroom_id', params.id);

      if (!countError) {
        setMemberCount(count || 0);
      }

      setClassroom(classroomData as unknown as ClassroomWithTeacher);
    } catch (err) {
      console.error('Error:', err);
      setError('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  // --- Block Renderer Component ---
  function BlockRenderer() {
    if (!Array.isArray(blocks) || blocks.length === 0) {
      return <div className="text-gray-600">No questions yet.</div>;
    }

    return (
      <div className="space-y-4">
        {blocks.map((block: AnyBlock, i: number) => (
          <div key={i} className="rounded-lg border p-4 mb-4">
            {/* question */}
            <div className="font-semibold mb-2">{block.question}</div>

            {/* fill */}
            {block.type === "fill" && (
              <input
                className="w-full rounded-md border px-3 py-2"
                value={(answers[i] as FillAns)?.text ?? ""}
                onChange={(e) => setFill(i, e.target.value)}
                placeholder="Your answer"
              />
            )}

            {/* multi */}
            {block.type === "multi" && (
              <div className="space-y-2">
                {(block as MultiBlock).options.map((opt, optIdx) => {
                  const chosen = (answers[i] as MultiAns)?.choice;
                  return (
                    <label key={optIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`q-${i}`}
                        checked={chosen === optIdx}
                        onChange={() => setMulti(i, optIdx)}
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* order */}
            {block.type === "order" && (
              <div className="space-y-2">
                {(answers[i] as OrderAns)?.items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="flex-1 rounded-md border px-3 py-2 bg-white">{item}</div>
                    <button
                      type="button"
                      className="rounded border px-2 py-1"
                      onClick={() => moveOrder(i, idx, -1)}
                      aria-label="Move up"
                    >↑</button>
                    <button
                      type="button"
                      className="rounded border px-2 py-1"
                      onClick={() => moveOrder(i, idx, +1)}
                      aria-label="Move down"
                    >↓</button>
                  </div>
                ))}
              </div>
            )}

            {/* match - optional for later */}
            {block.type === "match" && (
              <div className="text-gray-500 italic">Matching questions coming soon...</div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (loading) {
    return (
      <StudentGate>
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading classroom...</p>
          </div>
        </main>
      </StudentGate>
    );
  }

  if (error || !classroom) {
    return (
      <StudentGate>
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <div className="text-red-600 text-lg">⚠️ {error || "Classroom not found"}</div>
            <a
              href="/student"
              className="inline-block rounded-xl bg-blue-600 px-6 py-2 text-white hover:bg-blue-700 transition-colors"
            >
              Back to Dashboard
            </a>
          </div>
        </main>
      </StudentGate>
    );
  }

  return (
    <StudentGate>
      <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{classroom.name}</h1>
            <p className="text-gray-600 mt-1">
              Teacher: {classroom.teacher?.display_name || 'Unknown'}
            </p>
          </div>
          <a
            href="/student"
            className="rounded-xl border border-gray-300 bg-white px-4 py-2 hover:bg-gray-50 transition-colors"
          >
            Dashboard
          </a>
        </div>

        {/* Classroom Info Card */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-lg">
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center p-4 rounded-xl bg-blue-50">
              <div className="text-3xl font-bold text-blue-600">{memberCount}</div>
              <div className="text-sm text-gray-600 mt-1">Students</div>
            </div>
            
            <div className="text-center p-4 rounded-xl bg-green-50">
              <div className="text-lg font-mono font-bold text-green-600">{classroom.join_code}</div>
              <div className="text-sm text-gray-600 mt-1">Join Code</div>
            </div>
            
            <div className="text-center p-4 rounded-xl bg-purple-50">
              <div className="text-sm font-semibold text-purple-600">
                {new Date(classroom.created_at).toLocaleDateString()}
              </div>
              <div className="text-sm text-gray-600 mt-1">Created</div>
            </div>
          </div>
        </div>

        {/* Active Session Card */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-lg">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">🎯 Active Session</h2>
          {!sessionData?.active && <div className="rounded-md bg-yellow-50 p-3 text-yellow-800 mb-4">Session ended. Waiting for the next one.</div>}
          {sessionError && (
            <div className="text-red-600 text-sm mb-4">Error: {sessionError}</div>
          )}
          {info && (
            <div className="text-blue-600 text-sm mb-4">{info}</div>
          )}
          {!sessionData ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
              <p className="text-gray-600">Checking for active sessions...</p>
            </div>
          ) : !sessionData.active ? (
            <div className="text-center py-8">
              <div className="text-6xl mb-4">😴</div>
              <p className="text-gray-600 text-lg">No active session yet.</p>
              <p className="text-gray-500 text-sm mt-2">Your teacher will start a session soon!</p>
            </div>
          ) : (
            <div>
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-6 mb-4">
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                  📚 {sessionData.topic}
                </h3>
                <p className="text-gray-600 text-sm">Your teacher has started a live session!</p>
              </div>
              
              {!showQuiz ? (
                <button
                  onClick={() => setShowQuiz(true)}
                  className="w-full rounded-xl bg-green-600 px-6 py-3 text-white font-semibold hover:bg-green-700 transition-colors shadow-lg hover:shadow-xl"
                >
                  🚀 Join Now
                </button>
              ) : (
                <div className="mt-4">
                  {v2Quiz ? (
                    <QuizV2Display
                      quiz={v2Quiz}
                      onSubmit={async (answers) => {
                        // Log runId for debugging
                        console.log("Submitting with runId:", sessionData?.runId);
                        
                        if (!sessionData?.runId) {
                          console.error("Error: runId is undefined");
                          alert("Cannot submit - session ID is missing!");
                          return;
                        }

                        const r = await fetch("/api/quiz/submit", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ runId: sessionData.runId, answers }),
                        });
                        const data = await r.json();
                        if (!r.ok) {
                          console.error("Failed to save submission:", data?.error || data);
                          alert(`Submit failed: ${data?.error || JSON.stringify(data)}`);
                          return;
                        }
                        setV2Result(data.result); // keep this outside the v2Quiz branch so it persists
                        setV2Feedback(data.feedback);
                      }}
                    />
                  ) : (
                    <div>No questions yet.</div>
                  )}

                  {/* ✅ Always render result if present - persists even after session ends */}
                  {v2Result && (
                    <QuizV2Result
                      total={v2Result.total}
                      correct={v2Result.correct}
                      per_question={v2Result.per_question}
                      feedback={v2Feedback}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Summary Renderer */}
        {sessionData?.summary && (
          <div className="mt-6 rounded-lg border p-4 bg-white">
            <div className="text-lg font-semibold">Your Result</div>
            <div className="mt-2">⭐ {sessionData.summary.score_stars} / 10</div>

            <div className="mt-3">
              <div className="font-medium">Strengths</div>
              <ul className="list-disc pl-5">
                {sessionData.summary.feedback.strengths.map((s: string, i: number) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className="mt-3">
              <div className="font-medium">Weaknesses</div>
              <ul className="list-disc pl-5">
                {sessionData.summary.feedback.weaknesses.map((w: string, i: number) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>

            {sessionData.summary.resources?.length > 0 && (
              <div className="mt-3">
                <div className="font-medium">Suggested Resources</div>
                <ul className="list-disc pl-5">
                  {sessionData.summary.resources.map((r: any, i: number) => (
                    <li key={i}>
                      <a
                        href={r.url}
                        target="_blank"
                        className="underline text-blue-600"
                      >
                        {r.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Welcome Message */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-lg">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Welcome to the Classroom!</h2>
          <p className="text-gray-600 leading-relaxed">
            You've successfully joined <span className="font-semibold text-gray-900">{classroom.name}</span>.
            This classroom is taught by <span className="font-semibold text-gray-900">{classroom.teacher?.display_name}</span>.
          </p>
          <p className="text-gray-600 mt-4 leading-relaxed">
            Stay tuned for learning sessions and activities from your teacher. You can access solo learning
            sessions from your dashboard anytime.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-lg">
          <h3 className="text-xl font-semibold mb-4">Quick Actions</h3>
          <div className="max-w-md mx-auto">
            <a
              href="/"
              className="flex items-center gap-3 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
            >
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <div>
                <div className="font-semibold text-gray-900">Start Solo Learning</div>
                <div className="text-sm text-gray-600">Practice on your own</div>
              </div>
            </a>
          </div>
        </div>
      </div>
    </main>
    </StudentGate>
  );
}

