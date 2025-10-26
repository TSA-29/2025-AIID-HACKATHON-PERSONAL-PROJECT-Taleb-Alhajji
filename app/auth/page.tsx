/**
 * Authentication page for GenInterLearnAI (Teacher/Student only)
 * 
 * This page handles Supabase authentication with sign-up and sign-in flows.
 * - Teachers: Email/password authentication required
 * - Students: Email/password authentication with display name
 * 
 * SIGN-UP FLOW:
 * - User submits email/password -> triggers Supabase email confirmation
 * - UI shows "Check your email" message (NO profile fetch at this stage)
 * - User clicks email link -> redirects to /auth/callback -> profile is created/fetched there
 * 
 * SIGN-IN FLOW:
 * - User submits email/password -> session is created immediately
 * - Auth state listener detects session -> fetches profile -> redirects by role
 * 
 * WHY WE DON'T FETCH PROFILES DURING SIGN-UP:
 * - Profile doesn't exist until email is confirmed and database trigger runs
 * - Attempting to fetch during sign-up causes "Profile not found" error
 */

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";
import { UserRole, profileToUser, setUser } from "@/src/lib/user";

// Force dynamic rendering to avoid build-time prerendering issues with Supabase
export const dynamic = 'force-dynamic';

export default function AuthPage() {
  const supabase = createClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<"teacher" | "student">("student");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Sign-up specific states
  const [isSignUp, setIsSignUp] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [signUpSuccess, setSignUpSuccess] = useState(false);
  
  // Check if user is already authenticated on mount
  // This prevents the redirect loop by only running once and cleaning up properly
  useEffect(() => {
    let mounted = true;
    
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !mounted) return;
      
      const { data: prof } = await supabase.from("profiles").select("role").eq("id", session.user.id).single();
      if (!prof || !mounted) return;
      
      // Redirect to their respective dashboard
      if (prof.role === "teacher") {
        router.replace("/teacher/dashboard");
      } else {
        router.replace("/student");
      }
    };
    
    checkAuth();
    
    return () => { mounted = false; };
  }, [router, supabase]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      // 1) Sign in
      const { data, error: sErr } = await supabase.auth.signInWithPassword({ email, password });
      if (sErr) {
        setError(sErr.message || "Sign-in failed");
        return;
      }
      const session = data.session;
      if (!session) {
        setError("No active session");
        return;
      }

      // 2) Fetch profile role
      const { data: prof, error: pErr } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (pErr || !prof) {
        setError(pErr?.message || "Profile not found");
        await supabase.auth.signOut();
        return;
      }

      // 3) Enforce role match strictly
      if (prof.role !== selectedRole) {
        await supabase.auth.signOut(); // ✅ hard stop
        setError(`Role mismatch: this account is "${prof.role}". Switch the role tab or use another account.`);
        return;
      }

      // 4) Redirect by role (only after we pass the check)
      if (prof.role === "teacher") router.replace("/teacher/dashboard");
      else router.replace("/student");
    } catch (e: any) {
      console.error("Sign-in error:", e);
      setError(e?.message || "Unexpected error");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSignUpSuccess(false);
    setLoading(true);
    try {
      // Validate inputs
      if (!email || !password) {
        setError("Email and password are required");
        return;
      }
      
      if (!displayName.trim()) {
        setError("Display name is required");
        return;
      }

      // SIGN-UP FLOW: Trigger email confirmation, show success message
      // DO NOT fetch profile here - it won't exist until email is confirmed
      const { error: sErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            role: selectedRole,
            display_name: displayName || email.split('@')[0],
          },
        },
      });

      if (sErr) {
        setError(sErr.message || "Sign-up failed");
        return;
      }

      // Show success message - profile will be created after email confirmation
      setSignUpSuccess(true);
    } catch (e: any) {
      console.error("Sign-up error:", e);
      setError(e?.message || "Unexpected error");
    } finally {
      setLoading(false);
    }
  }

  const tabs: UserRole[] = ["teacher", "student"];
  
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="w-full max-w-md space-y-6 rounded-2xl border bg-white shadow-lg p-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Welcome to StudyBuddy!</h1>
          <p className="text-gray-600 mt-2">AI-powered interactive learning platform</p>
        </div>
        
        {/* Tab Navigation: Teacher/Student */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-gray-100 rounded-lg">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setSelectedRole(tab)}
              className={`py-3 text-sm font-semibold rounded-md transition-all ${
                selectedRole === tab
                  ? "bg-white text-black shadow-md"
                  : "text-gray-600 hover:text-black"
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
        
        {/* Sign In / Sign Up Toggle */}
        <div className="flex justify-center gap-4 text-sm">
          <button
            onClick={() => setIsSignUp(false)}
            className={`${!isSignUp ? "text-blue-600 font-semibold" : "text-gray-600"}`}
          >
            Sign In
          </button>
          <span className="text-gray-400">|</span>
          <button
            onClick={() => setIsSignUp(true)}
            className={`${isSignUp ? "text-blue-600 font-semibold" : "text-gray-600"}`}
          >
            Sign Up
          </button>
        </div>
        
        {/* Success Message (Sign-Up) */}
        {signUpSuccess && (
          <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
            <strong>Check your email to confirm your account.</strong>
            <p className="mt-1 text-xs">We've sent a confirmation link to {email}. Click the link to activate your account.</p>
          </div>
        )}
        
        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}
        
        {/* Auth Form */}
        <form onSubmit={isSignUp ? handleSignUp : handleSignIn} className="space-y-4">
          <p className="text-sm text-gray-600">
            {selectedRole === "teacher" 
              ? (isSignUp ? "Create a teacher account" : "Sign in to access your teacher dashboard")
              : (isSignUp ? "Create a student account" : "Sign in to continue learning")}
          </p>
          
          {isSignUp && (
            <input
              className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
              placeholder="Display Name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          )}
          
          <input
            className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
            placeholder="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          
          <input
            className="w-full rounded-xl border border-gray-300 px-4 py-3 focus:border-blue-500 focus:outline-none"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          
          <button
            type="submit"
            disabled={loading}
            className={`w-full rounded-xl px-4 py-3 text-white font-semibold transition-colors ${
              selectedRole === "teacher"
                ? "bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400"
                : "bg-green-600 hover:bg-green-700 disabled:bg-green-400"
            }`}
          >
            {loading ? "Processing..." : `${isSignUp ? "Sign Up" : "Sign In"} as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)}`}
          </button>
        </form>
      </div>
    </main>
  );
}

