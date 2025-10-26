"use client";
/**
 * FeedbackBoard Component - Display of student feedback from run submissions
 * Shows strengths, weaknesses, tips, and resources for the current/last classroom run
 */
import { useEffect, useState } from "react";
import { createClient } from "@/src/lib/supabase/client";

interface FeedbackItem {
  id: string;
  student_id: string;
  student_name: string;
  feedback?: {
    strengths?: string[];
    weaknesses?: string[];
    tips?: string[];
    resources?: { title: string; url: string }[];
  };
  submitted_at: string;
  has_feedback: boolean;
  strengths_count: number;
  weaknesses_count: number;
  tips_count: number;
  resources_count: number;
}

interface FeedbackBoardProps {
  runId: string | null;
  isActive: boolean;
}

export default function FeedbackBoard({ runId, isActive }: FeedbackBoardProps) {
  const [feedbackData, setFeedbackData] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!runId) {
      setFeedbackData([]);
      setLoading(false);
      return;
    }

    loadFeedback();
    
    // Set up real-time subscription to run_submissions table
    const supabase = createClient();
    
    const feedbackChannel = supabase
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
          console.log("📝 New feedback detected:", payload);
          loadFeedback();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(feedbackChannel);
    };
  }, [runId]);

  const loadFeedback = async () => {
    if (!runId) {
      console.log("❌ No runId provided");
      return;
    }
    
    console.log("🔍 Loading feedback for runId:", runId);
    
    try {
      setError(null);
      const url = `/api/teacher/feedback?runId=${runId}`;
      console.log("📡 Fetching:", url);
      
      const res = await fetch(url);
      const json = await res.json();
      
      console.log("📥 Feedback API Response:", {
        ok: res.ok,
        status: res.status,
        data: json
      });
      
      if (res.ok) {
        console.log("📝 Raw feedback data:", json.items);
        setFeedbackData(json.items || []);
        console.log(`✅ Loaded feedback for ${json.count || 0} submissions`);
      } else {
        console.log("❌ API Error:", json.error);
        setError(json.error || "Failed to load feedback");
      }
    } catch (e: any) {
      console.error("❌ Error loading feedback:", e);
      setError(e?.message || "Error loading feedback");
    } finally {
      setLoading(false);
    }
  };

  if (!runId) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📝 Student Feedback</h2>
        <div className="text-center py-8 text-gray-500">
          <p>No active session</p>
          <p className="text-sm mt-2">Start a session to see student feedback here</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📝 Student Feedback</h2>
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading feedback...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
        <h2 className="text-lg font-semibold mb-4">📝 Student Feedback</h2>
        <div className="text-center py-8 text-red-600">
          <p>⚠️ {error}</p>
        </div>
      </div>
    );
  }

  // Calculate statistics
  const totalSubmissions = feedbackData.length;
  const submissionsWithFeedback = feedbackData.filter(item => item.has_feedback).length;
  const avgStrengths = totalSubmissions > 0
    ? Math.round(feedbackData.reduce((acc, item) => acc + item.strengths_count, 0) / totalSubmissions)
    : 0;
  const avgWeaknesses = totalSubmissions > 0
    ? Math.round(feedbackData.reduce((acc, item) => acc + item.weaknesses_count, 0) / totalSubmissions)
    : 0;

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">📝 Student Feedback</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            Run ID: {runId?.slice(0, 8)}...
          </span>
          <button
            onClick={loadFeedback}
            className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 transition-colors"
            title="Refresh feedback"
          >
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Statistics Summary */}
      {totalSubmissions > 0 && (
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-blue-50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{totalSubmissions}</div>
            <div className="text-sm text-blue-800">Submissions</div>
          </div>
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{submissionsWithFeedback}</div>
            <div className="text-sm text-green-800">With Feedback</div>
          </div>
          <div className="bg-purple-50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-purple-600">{avgStrengths}</div>
            <div className="text-sm text-purple-800">Avg. Strengths</div>
          </div>
          <div className="bg-orange-50 rounded-xl p-4 text-center">
            <div className="text-2xl font-bold text-orange-600">{avgWeaknesses}</div>
            <div className="text-sm text-orange-800">Avg. Weaknesses</div>
          </div>
        </div>
      )}

      {/* Feedback List */}
      {feedbackData.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>No submissions yet</p>
          <p className="text-sm mt-2">
            Students haven't submitted answers for this session yet
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="text-sm font-medium text-gray-700 mb-2">
            Student Feedback ({feedbackData.length})
          </div>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {feedbackData
              .sort((a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime())
              .map((item, index) => {
                const isLatest = index === 0;
                
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 transition-all hover:shadow-md ${
                      item.has_feedback 
                        ? "border-gray-200 bg-white" 
                        : "border-gray-100 bg-gray-50"
                    } ${isLatest ? 'ring-2 ring-blue-500' : ''}`}
                  >
                    {isLatest && (
                      <div className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
                        Latest
                      </div>
                    )}
                    <div className="flex items-center justify-between mb-3">
                      <div className="font-medium text-gray-900">
                        {item.student_name}
                      </div>
                      <div className="text-xs text-gray-600">
                        {new Date(item.submitted_at).toLocaleString()}
                      </div>
                    </div>
                    
                    {item.has_feedback ? (
                      <div className="space-y-3">
                        {/* Strengths */}
                        {item.feedback?.strengths && item.feedback.strengths.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-green-700 mb-1">Strengths:</div>
                            <div className="flex flex-wrap gap-1">
                              {item.feedback.strengths.map((strength, idx) => (
                                <span key={idx} className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded">
                                  {strength}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Weaknesses */}
                        {item.feedback?.weaknesses && item.feedback.weaknesses.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-orange-700 mb-1">Areas to improve:</div>
                            <div className="flex flex-wrap gap-1">
                              {item.feedback.weaknesses.map((weakness, idx) => (
                                <span key={idx} className="inline-block bg-orange-100 text-orange-800 text-xs px-2 py-1 rounded">
                                  {weakness}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Tips */}
                        {item.feedback?.tips && item.feedback.tips.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-blue-700 mb-1">Tips:</div>
                            <div className="flex flex-wrap gap-1">
                              {item.feedback.tips.map((tip, idx) => (
                                <span key={idx} className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                                  {tip}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {/* Resources */}
                        {item.feedback?.resources && item.feedback.resources.length > 0 && (
                          <div>
                            <div className="text-xs font-semibold text-purple-700 mb-1">Resources:</div>
                            <div className="space-y-1">
                              {item.feedback.resources.map((resource, idx) => (
                                <a
                                  key={idx}
                                  href={resource.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-block bg-purple-100 text-purple-800 text-xs px-2 py-1 rounded hover:bg-purple-200 transition-colors"
                                >
                                  {resource.title}
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-4 text-gray-500">
                        <p className="text-sm">No feedback available</p>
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