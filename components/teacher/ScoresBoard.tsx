"use client";
/**
 * ScoresBoard Component - Real-time display of student submissions
 * Shows scores and submission times for the current/last classroom run
 */
import { useEffect, useState } from "react";
import { createClient } from "@/src/lib/supabase/client";

interface Submission {
  id: string;
  student_id: string;
  result: {
    correct: number;
    total: number;
    percentage?: number;
  };
  feedback?: {
    strengths?: string[];
    weaknesses?: string[];
    tips?: string[];
    resources?: { title: string; url: string }[];
  };
  created_at: string;
  profiles?: {
    email?: string;
    name?: string;
  };
}

interface ScoresBoardProps {
  runId: string | null;
  isActive: boolean;
}

export default function ScoresBoard({ runId, isActive }: ScoresBoardProps) {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) {
      setSubmissions([]);
      setLoading(false);
      return;
    }

    loadSubmissions();
    
    // Set up real-time subscription to run_submissions table
    const supabase = createClient();
    
    const submissionsChannel = supabase
      .channel(`run_submissions:${runId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "run_submissions",
          filter: `run_id=eq.${runId}`,
        },
        (payload) => {
          console.log("📊 New submission detected:", payload);
          loadSubmissions();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(submissionsChannel);
    };
  }, [runId]);

  const loadSubmissions = async () => {
    if (!runId) {
      console.log("❌ No runId provided");
      return;
    }
    
    console.log("🔍 Loading submissions for runId:", runId);
    
    try {
      setError(null);
      // Try the new flexible endpoint first
      const url = `/api/teacher/scores?runId=${runId}`;
      console.log("📡 Fetching:", url);
      
      const res = await fetch(url);
      const json = await res.json();
      
      console.log("📥 API Response:", {
        ok: res.ok,
        status: res.status,
        data: json
      });
      
      if (res.ok) {
        console.log("📊 Raw submissions data:", json.items);
        setSubmissions(json.items || []);
        console.log(`✅ Loaded ${json.count || 0} submissions from ${json.tableUsed || 'unknown'}`);
        
        if (json.count === 0) {
          console.log("⚠️ No submissions found. Possible reasons:");
          console.log("  1. Students haven't submitted yet");
          console.log("  2. Wrong runId");
          console.log("  3. Table doesn't exist");
          console.log("  4. RLS policies blocking access");
          console.log("  Check Supabase: SELECT * FROM run_submissions WHERE run_id = '" + runId + "';");
        }
      } else {
        console.log("❌ API Error:", json.error);
        setError(json.error || "Failed to load submissions");
      }
    } catch (e: any) {
      console.error("❌ Error loading submissions:", e);
      setError(e?.message || "Error loading submissions");
    } finally {
      setLoading(false);
    }
  };

  if (!runId) {
    console.log("⚠️ ScoresBoard: No runId provided");
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📊 Scores Board</h2>
        <div className="text-center py-8 text-gray-500">
          <p>No active session</p>
          <p className="text-sm mt-2">Start a session to see student submissions here</p>
          <p className="text-xs mt-2 text-red-600">Debug: runId is null or undefined</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📊 Scores Board</h2>
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading submissions...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📊 Scores Board</h2>
        <div className="text-center py-8 text-red-600">
          <p>⚠️ {error}</p>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalSubmissions = submissions.length;
  const avgScore = totalSubmissions > 0
    ? Math.round(
        submissions.reduce((acc, s) => {
          const pct = s.result?.total ? (s.result.correct / s.result.total) * 100 : 0;
          return acc + pct;
        }, 0) / totalSubmissions
      )
    : 0;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">📊 Student Scores</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            Run ID: {runId?.slice(0, 8)}...
          </span>
          <button
            onClick={loadSubmissions}
            className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition-colors"
            title="Refresh scores"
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

      {/* Submissions List */}
      {submissions.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>No submissions yet</p>
          <p className="text-sm mt-2">
            Students haven't submitted answers for this session yet
          </p>
          <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
            <p className="text-sm text-yellow-800">
              <strong>Debug Info:</strong> If a student has submitted but you don't see their score here:
            </p>
            <ul className="text-xs text-yellow-700 mt-2 list-disc list-inside">
              <li>Check browser console for any errors</li>
              <li>Verify student completed the submission process</li>
              <li>Try clicking the Refresh button above</li>
              <li>Check if submission went to the correct table (run_submissions or run_participants)</li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-sm font-medium text-gray-700 mb-2">
            Recent Submissions ({submissions.length})
          </div>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {submissions
              .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
              .map((sub, index) => {
              const score = sub.result?.correct || 0;
              const total = sub.result?.total || 0;
              const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
              const studentName = sub.profiles?.name || sub.profiles?.email || "Unknown Student";
              
              // Color coding based on score
              let scoreColor = "text-red-600 bg-red-50 border-red-200";
              if (percentage >= 80) scoreColor = "text-green-600 bg-green-50 border-green-200";
              else if (percentage >= 60) scoreColor = "text-yellow-600 bg-yellow-50 border-yellow-200";
              else if (percentage >= 40) scoreColor = "text-orange-600 bg-orange-50 border-orange-200";
              
              // Add "Latest" badge for most recent submission
              const isLatest = index === 0;

              return (
                <div
                  key={sub.id}
                  className={`rounded-xl border p-4 transition-all hover:shadow-md ${scoreColor} ${isLatest ? 'ring-2 ring-blue-500' : ''}`}
                >
                  {isLatest && (
                    <div className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
                      Latest
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">
                        {studentName}
                      </div>
                      <div className="text-xs text-gray-600 mt-1">
                        Submitted {new Date(sub.created_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right ml-4">
                      <div className="text-2xl font-bold">
                        {percentage}%
                      </div>
                      <div className="text-sm">
                        {score}/{total}
                      </div>
                    </div>
                  </div>
                  
                  {/* Display strengths and weaknesses if available */}
                  {sub.feedback && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      {sub.feedback.strengths && sub.feedback.strengths.length > 0 && (
                        <div className="mb-2">
                          <div className="text-xs font-semibold text-green-700 mb-1">Strengths:</div>
                          <div className="flex flex-wrap gap-1">
                            {sub.feedback.strengths.slice(0, 2).map((strength, idx) => (
                              <span key={idx} className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded">
                                {strength}
                              </span>
                            ))}
                            {sub.feedback.strengths.length > 2 && (
                              <span className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded">
                                +{sub.feedback.strengths.length - 2} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      
                      {sub.feedback.weaknesses && sub.feedback.weaknesses.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-orange-700 mb-1">Areas to improve:</div>
                          <div className="flex flex-wrap gap-1">
                            {sub.feedback.weaknesses.slice(0, 2).map((weakness, idx) => (
                              <span key={idx} className="inline-block bg-orange-100 text-orange-800 text-xs px-2 py-1 rounded">
                                {weakness}
                              </span>
                            ))}
                            {sub.feedback.weaknesses.length > 2 && (
                              <span className="inline-block bg-orange-100 text-orange-800 text-xs px-2 py-1 rounded">
                                +{sub.feedback.weaknesses.length - 2} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}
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

