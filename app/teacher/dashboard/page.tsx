"use client";
/**
 * Teacher Dashboard - Simplified landing page with navigation cards
 * 
 * Teachers can navigate to:
 * - Manage Classrooms: View and manage all classrooms
 */
import Link from "next/link";
import TeacherGate from "@/src/components/TeacherGate";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function TeacherDashboard() {
  return (
    <TeacherGate>
      <main className="min-h-screen p-6 bg-gradient-to-br from-purple-50 to-blue-50">
        <div className="mx-auto max-w-3xl space-y-6">
          {/* Header with Logout */}
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900">Teacher Dashboard</h1>
            <a
              href="/logout"
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 hover:bg-gray-50 transition-colors"
              title="Sign out"
            >
              Logout
            </a>
          </div>

          {/* Navigation Cards */}
          <div className="max-w-xl mx-auto space-y-4">
            {/* Manage Classrooms Card */}
            <Link href="/teacher/classrooms">
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg hover:shadow-xl transition-shadow cursor-pointer">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">🏫 Manage Classrooms</h2>
                  <p className="text-sm text-gray-600 mt-2">
                    View, create, and manage all your classrooms. Access join codes and classroom settings.
                  </p>
                </div>
                <div className="mt-4 text-indigo-600 font-medium">
                  Open Classrooms →
                </div>
              </div>
            </Link>

            {/* Classroom History Card */}
            <Link href="/teacher/history">
              <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-lg hover:shadow-xl transition-shadow cursor-pointer">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">📚 Classroom History</h2>
                  <p className="text-sm text-gray-600 mt-2">
                    View all classroom sessions, student submissions, and scores. Track progress across all your classrooms.
                  </p>
                </div>
                <div className="mt-4 text-purple-600 font-medium">
                  View History →
                </div>
              </div>
            </Link>
          </div>
        </div>
      </main>
    </TeacherGate>
  );
}