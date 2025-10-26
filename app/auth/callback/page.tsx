/**
 * Auth Callback Page
 * 
 * This page handles the redirect after email confirmation.
 * When a user clicks the confirmation link in their email, Supabase redirects here.
 * 
 * Flow:
 * 1. Get session from Supabase (handles hash/query params automatically)
 * 2. Fetch profile from public.profiles by session.user.id
 * 3. If missing, insert default profile with role='student' and refetch
 * 4. Redirect to appropriate dashboard based on role
 */

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";
import { profileToUser, setUser } from "@/src/lib/user";
import Link from "next/link";

// Force dynamic rendering to avoid build-time prerendering issues with Supabase
export const dynamic = 'force-dynamic';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    handleCallback();
  }, []);

  const handleCallback = async () => {
    try {
      const supabase = createClient();
      
      // Get the session (Supabase automatically handles the hash/query params)
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session) {
        setError("No session found. Please sign in again.");
        return;
      }
      
      // Fetch profile from public.profiles
      let { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      
      // If missing, insert default profile and refetch
      if (!profile) {
        const { error: insertError } = await supabase
          .from('profiles')
          .insert({ id: session.user.id, role: 'student' });
        
        if (insertError) {
          console.error("Failed to create profile:", insertError);
          setError("Failed to create profile. Please try again.");
          return;
        }
        
        // Refetch the profile
        const { data: newProfile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .single();
        
        profile = newProfile;
      }
      
      if (!profile) {
        setError("Failed to load profile. Please try again.");
        return;
      }
      
      // Store user data in localStorage for backward compatibility
      const userData = profileToUser(profile, session.user.email || undefined);
      setUser(userData);
      
      // Redirect based on role
      if (profile.role === "teacher") {
        router.replace("/teacher/dashboard");
      } else {
        router.replace("/student");
      }
      
    } catch (err) {
      console.error("Auth callback error:", err);
      setError(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="w-full max-w-md space-y-6 rounded-2xl border bg-white shadow-lg p-8 text-center">
        {error ? (
          <div>
            <div className="text-red-600 text-lg font-semibold mb-2">Authentication Error</div>
            <p className="text-gray-600 text-sm mb-4">{error}</p>
            <Link 
              href="/auth" 
              className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Return to Sign In
            </Link>
          </div>
        ) : (
          <div>
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <h2 className="text-xl font-semibold text-gray-900">Confirming your account...</h2>
            <p className="text-gray-600 text-sm mt-2">Please wait while we set up your profile.</p>
          </div>
        )}
      </div>
    </main>
  );
}

