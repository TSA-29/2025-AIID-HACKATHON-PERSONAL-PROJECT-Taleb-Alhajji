"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getUser } from "@/src/lib/user";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function StudentDashboard() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [user, setUser] = useState<{ name: string; role: string } | null>(null);

  useEffect(() => {
    setMounted(true);
    
    // Check localStorage first for quick access
    const u = getUser();
    if (u && u.role === "student") {
      setUser({ name: u.name, role: u.role });
      return;
    }
    
    // If no valid user in localStorage, verify with Supabase
    const verifyWithSupabase = async () => {
      try {
        const { createClient, getProfile } = await import("@/src/lib/supabase/client");
        const supabase = createClient();
        
        // Get current session
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          router.replace("/auth");
          return;
        }
        
        // Get profile to verify role
        const profile = await getProfile();
        if (!profile || profile.role !== "student") {
          router.replace("/auth");
          return;
        }
        
        // Update localStorage with verified user
        const { profileToUser, setUser: setStoredUser } = await import("@/src/lib/user");
        const userData = profileToUser(profile, session.user.email || undefined);
        setStoredUser(userData);
        setUser({ name: userData.name, role: userData.role });
      } catch (error) {
        console.error("Student auth verification error:", error);
        router.replace("/auth");
      }
    };
    
    verifyWithSupabase();
  }, [router]);

  if (!mounted || !user) return null;

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900">Welcome, Student</h1>
          <p className="text-gray-600 mt-2">Choose how you want to learn today</p>
        </div>

        {/* Action Cards - 2x2 Grid with Horizontal Layout */}
        <div className="grid md:grid-cols-2 gap-5">
          {/* Join a Classroom Card */}
          <Link
            href="/join"
            className="group relative overflow-hidden rounded-xl border-2 border-gray-200 bg-white p-6 shadow-md transition-all hover:border-blue-500 hover:shadow-lg hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-100 flex items-center justify-center group-hover:bg-blue-500 transition-colors flex-shrink-0">
                <svg
                  className="w-8 h-8 text-blue-600 group-hover:text-white transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-gray-900 mb-1">Join a Classroom</h2>
                <p className="text-sm text-gray-600 line-clamp-2">
                  Enter a class code to join your teacher's live session and learn with your peers
                </p>
              </div>
            </div>
          </Link>

          {/* Solo Learning Card */}
          <Link
            href="/student/solo"
            className="group relative overflow-hidden rounded-xl border-2 border-gray-200 bg-white p-6 shadow-md transition-all hover:border-green-500 hover:shadow-lg hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center group-hover:bg-green-500 transition-colors flex-shrink-0">
                <svg
                  className="w-8 h-8 text-green-600 group-hover:text-white transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-gray-900 mb-1">Solo Learning</h2>
                <p className="text-sm text-gray-600 line-clamp-2">
                  Study independently with AI-generated questions tailored to your own pace and interests
                </p>
              </div>
            </div>
          </Link>

          {/* PDF Quiz Card - NEW */}
          <Link
            href="/student/pdf-quiz"
            className="group relative overflow-hidden rounded-xl border-2 border-gray-200 bg-white p-6 shadow-md transition-all hover:border-orange-500 hover:shadow-lg hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-orange-100 flex items-center justify-center group-hover:bg-orange-500 transition-colors flex-shrink-0">
                <svg
                  className="w-8 h-8 text-orange-600 group-hover:text-white transition-colors"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z M9 3v2m6-2v2"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-gray-900 mb-1">PDF Quiz</h2>
                <p className="text-sm text-gray-600 line-clamp-2">
                  Upload any PDF and get AI-generated quiz questions with personalized feedback
                </p>
              </div>
            </div>
          </Link>

          {/* AI Document Summarizer Card */}
          <Link
            href="/student/documents"
            className="group relative overflow-hidden rounded-xl border-2 border-gray-200 bg-white p-6 shadow-md transition-all hover:border-purple-500 hover:shadow-lg hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-purple-100 flex items-center justify-center group-hover:bg-purple-500 transition-colors flex-shrink-0">
                <svg
                  className="w-8 h-8 text-purple-600 group-hover:text-white transition-colors"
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
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-gray-900 mb-1">AI Summarizer</h2>
                <p className="text-sm text-gray-600 line-clamp-2">
                  Upload PDFs or text files and get AI-powered summaries to boost your study efficiency
                </p>
              </div>
            </div>
          </Link>
        </div>

        {/* Quick Links */}
        <div className="bg-white rounded-2xl border-2 border-gray-200 p-6 shadow-lg">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Links</h3>
          <div className="space-y-3">
            <Link
              href="/student/simple-history"
              className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <span className="text-gray-700">My Classes & Scores</span>
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>

        {/* Footer Links */}
        <div className="flex justify-center pt-4">
          <a
            href="/logout"
            className="text-red-600 hover:text-red-700 font-medium transition-colors"
          >
            Logout
          </a>
        </div>
      </div>
    </main>
  );
}

