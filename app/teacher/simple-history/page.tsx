"use client";
/**
 * Simplified Teacher Classroom History Page
 * Shows all classrooms with their names and scores in a simple, clean layout
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import TeacherGate from "@/src/components/TeacherGate";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

type SimpleRun = {
  id: string;
  topic: string;
  status: string;
  created_at: string;
  submissions_count: number;
  average_score: number;
};

type SimpleClassroom = {
  id: string;
  name: string;
  join_code: string;
  created_at: string;
  runs_count: number;
  submissions_count: number;
  average_score: number;
  runs: SimpleRun[];
};

export default function SimpleTeacherHistory() {
  const [classrooms, setClassrooms] = useState<SimpleClassroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/teacher/simple-classroom-history");
      const json = await res.json();
      
      if (res.ok) {
        setClassrooms(json.classrooms || []);
      } else {
        setError(json.error || "Failed to load history");
      }
    } catch (e: any) {
      setError(e?.message || "Error loading history");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <TeacherGate>
        <main className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading classroom history...</p>
          </div>
        </main>
      </TeacherGate>
    );
  }

  return (
    <TeacherGate>
      <main className="min-h-screen p-6 bg-gradient-to-br from-purple-50 to-blue-50">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">📚 Classroom History</h1>
              <p className="text-gray-600 mt-1">View your classrooms and student scores</p>
            </div>
            <div className="flex gap-2">
              <Link
                href="/teacher/dashboard"
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 hover:bg-gray-50 transition-colors"
              >
                Dashboard
              </Link>
              <button
                onClick={loadHistory}
                className="rounded-xl border border-blue-600 text-blue-600 px-4 py-2 hover:bg-blue-50 transition-colors"
              >
                🔄 Refresh
              </button>
            </div>
          </div>

          {/* Error State */}
          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
              <p className="text-red-600">⚠️ {error}</p>
            </div>
          )}

          {/* Empty State */}
          {!error && classrooms.length === 0 && (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center shadow-lg">
              <div className="text-6xl mb-4">📝</div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No Classroom History Yet</h2>
              <p className="text-gray-600 mb-4">
                Create a classroom and start a session to see history here.
              </p>
              <Link
                href="/teacher/dashboard"
                className="inline-block rounded-xl bg-blue-600 px-6 py-3 text-white font-semibold hover:bg-blue-700 transition-colors"
              >
                Go to Dashboard
              </Link>
            </div>
          )}

          {/* Classrooms List */}
          {classrooms.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {classrooms.map((classroom) => (
                <div
                  key={classroom.id}
                  className="rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden hover:shadow-xl transition-shadow"
                >
                  {/* Classroom Header */}
                  <div className="p-6 bg-gradient-to-r from-blue-500 to-purple-600 text-white">
                    <h2 className="text-xl font-bold mb-2">{classroom.name}</h2>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="bg-white/20 px-2 py-1 rounded">
                        {classroom.join_code}
                      </span>
                      <span className="opacity-80">
                        {new Date(classroom.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Classroom Stats */}
                  <div className="p-6 space-y-4">
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <div className="text-2xl font-bold text-blue-600">{classroom.runs_count}</div>
                        <div className="text-xs text-gray-600">Sessions</div>
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-purple-600">{classroom.submissions_count}</div>
                        <div className="text-xs text-gray-600">Submissions</div>
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-green-600">{classroom.average_score}%</div>
                        <div className="text-xs text-gray-600">Avg Score</div>
                      </div>
                    </div>

                    {/* Recent Sessions */}
                    {classroom.runs.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-sm font-semibold text-gray-700">Recent Sessions</h3>
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {classroom.runs.slice(0, 3).map((run) => (
                            <div key={run.id} className="bg-gray-50 rounded-lg p-3">
                              <div className="flex justify-between items-start">
                                <div className="flex-1">
                                  <div className="font-medium text-sm text-gray-900">{run.topic}</div>
                                  <div className="text-xs text-gray-600">
                                    {new Date(run.created_at).toLocaleDateString()}
                                  </div>
                                </div>
                                <div className="text-right ml-2">
                                  <div className="text-sm font-bold text-purple-600">{run.average_score}%</div>
                                  <div className="text-xs text-gray-600">{run.submissions_count} students</div>
                                </div>
                              </div>
                            </div>
                          ))}
                          {classroom.runs.length > 3 && (
                            <div className="text-center text-xs text-gray-500 pt-1">
                              +{classroom.runs.length - 3} more sessions
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Action Button */}
                    <Link
                      href={`/teacher/classroom/${classroom.id}`}
                      className="block w-full text-center rounded-xl bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 transition-colors"
                    >
                      Open Classroom
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </TeacherGate>
  );
}