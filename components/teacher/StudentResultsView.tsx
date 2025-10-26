"use client";
/**
 * StudentResultsView Component - Display complete student submission results
 * Shows exactly what students see after submitting their answers
 */
import { useEffect, useState } from "react";
import { createClient } from "@/src/lib/supabase/client";

interface QuestionResult {
  id: string;
  question: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
}

interface Feedback {
  strengths?: string[];
  weaknesses?: string[];
  tips?: string[];
  resources?: { title: string; url: string }[];
}

interface StudentResult {
  id: string;
  student_id: string;
  student_name: string;
  student_email: string;
  submitted_at: string;
  score: {
    correct: number;
    total: number;
    percentage: number;
  };
  feedback?: Feedback;
  questions: QuestionResult[];
}

interface StudentResultsViewProps {
  runId: string | null;
  isActive: boolean;
}

export default function StudentResultsView({ runId, isActive }: StudentResultsViewProps) {
  const [studentResults, setStudentResults] = useState<StudentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedStudents, setExpandedStudents] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!runId) {
      setStudentResults([]);
      setLoading(false);
      return;
    }

    loadStudentResults();
    
    // Set up real-time subscription to run_submissions table
    const supabase = createClient();
    
    const resultsChannel = supabase
      .channel(`run_submissions:${runId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "run_submissions",
          filter: `run_id=eq.${runId}`,
        },
        (payload: any) => {
          console.log("📊 New submission detected:", payload);
          loadStudentResults();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(resultsChannel);
    };
  }, [runId]);

  const loadStudentResults = async () => {
    if (!runId) {
      console.log("❌ No runId provided");
      return;
    }
    
    console.log("🔍 Loading student results for runId:", runId);
    
    try {
      setError(null);
      const url = `/api/teacher/student-results?runId=${runId}`;
      console.log("📡 Fetching:", url);
      
      const res = await fetch(url);
      const json = await res.json();
      
      console.log("📥 API Response:", {
        ok: res.ok,
        status: res.status,
        data: json
      });
      
      if (res.ok) {
        console.log("📊 Raw student results data:", json.items);
        setStudentResults(json.items || []);
        console.log(`✅ Loaded results for ${json.count || 0} submissions`);
      } else {
        console.log("❌ API Error:", json.error);
        setError(json.error || "Failed to load student results");
      }
    } catch (e: any) {
      console.error("❌ Error loading student results:", e);
      setError(e?.message || "Error loading student results");
    } finally {
      setLoading(false);
    }
  };

  const toggleStudentExpanded = (studentId: string) => {
    setExpandedStudents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(studentId)) {
        newSet.delete(studentId);
      } else {
        newSet.add(studentId);
      }
      return newSet;
    });
  };

  if (!runId) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📊 Student Results</h2>
        <div className="text-center py-8 text-gray-500">
          <p>No active session</p>
          <p className="text-sm mt-2">Start a session to see student results here</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📊 Student Results</h2>
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading student results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📊 Student Results</h2>
        <div className="text-center py-8 text-red-600">
          <p>⚠️ {error}</p>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalSubmissions = studentResults.length;
  const avgScore = totalSubmissions > 0
    ? Math.round(
        studentResults.reduce((acc, student) => acc + student.score.percentage, 0) / totalSubmissions
      )
    : 0;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">📊 Student Results</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            Run ID: {runId?.slice(0, 8)}...
          </span>
          <button
            onClick={loadStudentResults}
            className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition-colors"
            title="Refresh results"
          >
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Statistics Summary */}
      {totalSubmissions > 0 && (
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-blue-50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{totalSubmissions}</div>
            <div className="text-sm text-blue-800">Submissions</div>
          </div>
          <div className="bg-purple-50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-purple-600">{avgScore}%</div>
            <div className="text-sm text-purple-800">Average Score</div>
          </div>
        </div>
      )}

      {/* Student Results List */}
      {studentResults.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>No submissions yet</p>
          <p className="text-sm mt-2">
            Students haven't submitted answers for this session yet
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-sm font-medium text-gray-700 mb-2">
            Student Submissions ({studentResults.length})
          </div>
          <div className="space-y-3">
            {studentResults.map((student, index) => {
              const isExpanded = expandedStudents.has(student.id);
              const isLatest = index === 0;
              
              // Color coding based on score
              let scoreColor = "text-red-600 bg-red-50 border-red-200";
              if (student.score.percentage >= 80) scoreColor = "text-green-600 bg-green-50 border-green-200";
              else if (student.score.percentage >= 60) scoreColor = "text-yellow-600 bg-yellow-50 border-yellow-200";
              else if (student.score.percentage >= 40) scoreColor = "text-orange-600 bg-orange-50 border-orange-200";
              
              return (
                <div
                  key={student.id}
                  className={`rounded-xl border p-4 transition-all hover:shadow-md ${scoreColor} ${isLatest ? 'ring-2 ring-blue-500' : ''}`}
                >
                  {isLatest && (
                    <div className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
                      Latest
                    </div>
                  )}
                  
                  {/* Student Summary - Always Visible */}
                  <div 
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => toggleStudentExpanded(student.id)}
                  >
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">
                        {student.student_name}
                      </div>
                      <div className="text-xs text-gray-600 mt-1">
                        Submitted {new Date(student.submitted_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right ml-4 flex items-center gap-2">
                      <div className="text-2xl font-bold">
                        {student.score.percentage}%
                      </div>
                      <div className="text-sm">
                        {student.score.correct}/{student.score.total}
                      </div>
                      <div className="ml-2">
                        {isExpanded ? (
                          <span className="text-gray-600">▼</span>
                        ) : (
                          <span className="text-gray-600">▶</span>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Expanded Student Details */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      {/* Score Summary */}
                      <div className="rounded-lg border p-4 mb-4">
                        <div className="text-lg font-semibold">
                          Score: {student.score.correct} / {student.score.total}
                        </div>
                      </div>

                      {/* Feedback Section */}
                      {student.feedback && (
                        <div className="rounded border p-4 space-y-2 mb-4">
                          <div className="font-medium">Personalized Feedback</div>

                          {!!student.feedback.strengths?.length && (
                            <div>
                              <div className="text-sm font-medium">Strengths</div>
                              <ul className="list-disc ml-5">
                                {student.feedback.strengths.map((s: string, i: number) => <li key={i}>{s}</li>)}
                              </ul>
                            </div>
                          )}

                          {!!student.feedback.weaknesses?.length && (
                            <div>
                              <div className="text-sm font-medium">Weaknesses</div>
                              <ul className="list-disc ml-5">
                                {student.feedback.weaknesses.map((s: string, i: number) => <li key={i}>{s}</li>)}
                              </ul>
                            </div>
                          )}

                          {!!student.feedback.tips?.length && (
                            <div>
                              <div className="text-sm font-medium">Tips</div>
                              <ul className="list-disc ml-5">
                                {student.feedback.tips.map((s: string, i: number) => <li key={i}>{s}</li>)}
                              </ul>
                            </div>
                          )}

                          {!!student.feedback.resources?.length && (
                            <div>
                              <div className="text-sm font-medium">Suggested Resources</div>
                              <ul className="list-disc ml-5">
                                {student.feedback.resources.map((r: any, i: number) => (
                                  <li key={i}>
                                    <a className="underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Question-by-Question Breakdown */}
                      <div className="space-y-3">
                        <div className="font-medium text-sm">Question Details</div>
                        {student.questions.map((question, qIndex) => (
                          <div key={question.id} className="rounded border p-3">
                            <div className="text-sm text-gray-500">Q{qIndex+1}</div>
                            <div className="font-medium mb-2">{question.question}</div>
                            <div className="text-sm">
                              <span className={question.is_correct ? "text-green-600" : "text-red-600"}>
                                {question.is_correct ? "Correct" : "Incorrect"}
                              </span>
                              {" · "}Your answer: <b>{question.user_answer || "—"}</b>
                              {" · "}Correct: <b>{question.correct_answer}</b>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}