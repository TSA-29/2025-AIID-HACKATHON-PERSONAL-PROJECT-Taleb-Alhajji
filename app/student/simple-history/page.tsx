"use client";
import { useEffect, useState } from "react";
import Link from "next/link";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function StudentSimpleHistory() {
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/student/classrooms");
        const j = await r.json();
        setClassrooms(j.classrooms ?? []);
      } catch (error) {
        console.error("Error fetching classroom data:", error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-yellow-600";
    return "text-red-600";
  };

  const getScoreBadge = (score: number) => {
    if (score >= 80) return "bg-green-100 text-green-800";
    if (score >= 60) return "bg-yellow-100 text-yellow-800";
    return "bg-red-100 text-red-800";
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">My Classes & Scores</h1>
        <Link href="/student" className="text-sm text-blue-600 hover:underline">Back to Dashboard</Link>
      </div>

      {loading ? (
        <div className="text-center py-8">Loading your classes...</div>
      ) : classrooms.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <div className="text-gray-500 mb-4">You haven't joined any classes yet.</div>
          <Link 
            href="/join" 
            className="inline-block bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Join a Class
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {classrooms.map((classroom) => (
            <div key={classroom.id} className="bg-white border rounded-lg shadow-sm p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">{classroom.name}</h2>
                  <p className="text-sm text-gray-500">
                    Joined {new Date(classroom.joinedAt).toLocaleDateString()}
                  </p>
                </div>
                {classroom.totalQuizzes > 0 && (
                  <div className={`px-3 py-1 rounded-full text-sm font-medium ${getScoreBadge(classroom.averageScore)}`}>
                    {classroom.averageScore}% Avg
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-2xl font-bold text-gray-900">{classroom.totalQuizzes}</div>
                  <div className="text-sm text-gray-500">Quizzes Taken</div>
                </div>
                {classroom.totalQuizzes > 0 && (
                  <>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className={`text-2xl font-bold ${getScoreColor(classroom.averageScore)}`}>
                        {classroom.averageScore}%
                      </div>
                      <div className="text-sm text-gray-500">Average Score</div>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="text-sm text-gray-900">
                        {classroom.lastQuizDate 
                          ? new Date(classroom.lastQuizDate).toLocaleDateString()
                          : "No quizzes yet"
                        }
                      </div>
                      <div className="text-sm text-gray-500">Last Activity</div>
                    </div>
                  </>
                )}
              </div>

              {classroom.topics && classroom.topics.length > 0 && (
                <div className="mb-4">
                  <div className="text-sm text-gray-500 mb-2">Topics covered:</div>
                  <div className="flex flex-wrap gap-2">
                    {classroom.topics.map((topic: string, index: number) => (
                      <span key={index} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                        {topic}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-start items-center pt-4 border-t">
                <Link
                  href={`/student/classroom/${classroom.id}`}
                  className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                >
                  View Class Details →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}