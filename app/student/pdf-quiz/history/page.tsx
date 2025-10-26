"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

type HistoryItem = {
  id: string;
  file_name: string;
  count: number;
  result?: {
    total: number;
    correct: number;
  };
  feedback?: {
    score_percentage: number;
    review_topics?: string[];
  };
  created_at: string;
  completed_at?: string;
};

export default function PDFQuizHistoryPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function fetchHistory() {
      try {
        const r = await fetch("/api/pdf-quiz/history");
        if (!r.ok) throw new Error("Failed to fetch history");
        const data = await r.json();
        setHistory(data.sessions || []);
      } catch (error) {
        console.error("Error fetching history:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchHistory();
  }, []);

  function toggleTopics(itemId: string) {
    setExpandedTopics(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  }

  function getScoreColor(percentage: number) {
    if (percentage >= 80) return "text-green-600";
    if (percentage >= 60) return "text-yellow-600";
    return "text-red-600";
  }

  function getScoreBgColor(percentage: number) {
    if (percentage >= 80) return "bg-green-50 border-green-200";
    if (percentage >= 60) return "bg-yellow-50 border-yellow-200";
    return "bg-red-50 border-red-200";
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">PDF Quiz History</h1>
        <Link href="/student/pdf-quiz" className="text-sm underline">
          Back to PDF Quiz
        </Link>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
          <p className="mt-2 text-gray-600">Loading history...</p>
        </div>
      ) : history.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border-2 border-gray-200">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <p className="mt-2 text-gray-600">No quiz history yet</p>
          <p className="text-sm text-gray-500 mt-1">
            Upload a PDF to create your first quiz!
          </p>
          <Link
            href="/student/pdf-quiz"
            className="mt-4 inline-block px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700"
          >
            Create PDF Quiz
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((item) => {
            const percentage = item.result
              ? Math.round((item.result.correct / item.result.total) * 100)
              : null;
            const isCompleted = !!item.completed_at;

            return (
              <div
                key={item.id}
                className="bg-white rounded-lg border-2 border-gray-200 p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-medium text-gray-900">
                        📄 {item.file_name}
                      </h3>
                      {!isCompleted && (
                        <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded">
                          In Progress
                        </span>
                      )}
                    </div>
                    
                    <div className="mt-2 flex items-center gap-4 text-sm text-gray-600">
                      <span>{item.count} questions</span>
                      <span>•</span>
                      <span>
                        {new Date(item.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {isCompleted && percentage !== null && (
                      <div className={`mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-lg border ${getScoreBgColor(percentage)}`}>
                        <span className={`text-lg font-bold ${getScoreColor(percentage)}`}>
                          {percentage}%
                        </span>
                        <span className="text-sm text-gray-600">
                          ({item.result?.correct}/{item.result?.total} correct)
                        </span>
                      </div>
                    )}

                    {item.feedback?.review_topics && item.feedback.review_topics.length > 0 && (
                      <div className="mt-3 bg-blue-50 border border-blue-200 rounded-md p-3">
                        <p className="text-sm font-medium text-blue-900 mb-1">
                          Review Topics:
                        </p>
                        <ul className="text-sm text-blue-800 space-y-1">
                          {(expandedTopics.has(item.id) 
                            ? item.feedback.review_topics 
                            : item.feedback.review_topics.slice(0, 2)
                          ).map((topic, idx) => (
                            <li key={idx} className="flex items-start">
                              <span className="mr-2">•</span>
                              <span>{topic}</span>
                            </li>
                          ))}
                          {item.feedback.review_topics.length > 2 && (
                            <li>
                              <button
                                onClick={() => toggleTopics(item.id)}
                                className="text-blue-600 hover:text-blue-700 font-medium underline text-sm mt-1"
                              >
                                {expandedTopics.has(item.id) 
                                  ? "Show less" 
                                  : `+${item.feedback.review_topics.length - 2} more`
                                }
                              </button>
                            </li>
                          )}
                        </ul>
                      </div>
                    )}
                  </div>

                  {isCompleted && (
                    <div className="ml-4">
                      {percentage !== null && percentage >= 80 ? (
                        <span className="text-4xl">🏆</span>
                      ) : percentage !== null && percentage >= 60 ? (
                        <span className="text-4xl">👍</span>
                      ) : (
                        <span className="text-4xl">📚</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex justify-center pt-4">
        <Link
          href="/student"
          className="text-gray-600 hover:text-gray-900 underline"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

