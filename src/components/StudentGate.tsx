/**
 * StudentGate component for GenInterLearnAI
 * 
 * Protects routes that should only be accessible to students.
 * Verifies role from Supabase profile and redirects if unauthorized.
 */

"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getUser, profileToUser, setUser } from "@/src/lib/user";
import { createClient, getProfile } from "@/src/lib/supabase/client";

export default function StudentGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ok, setOk] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const verifyStudent = async () => {
      try {
        // First check localStorage for quick access
        const localUser = getUser();
        
        // Also verify with Supabase for security
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          // Not authenticated
          router.replace("/auth");
          return;
        }
        
        // Fetch profile to verify role
        const profile = await getProfile();
        
        if (!profile) {
          // Profile not found
          router.replace("/auth");
          return;
        }
        
        if (profile.role !== "student") {
          // Not a student - redirect to teacher dashboard
          router.replace("/teacher/dashboard");
          return;
        }
        
        // Update localStorage if needed
        if (!localUser || localUser.id !== profile.id) {
          const userData = profileToUser(profile, user.email || undefined);
          setUser(userData);
        }
        
        // All checks passed
        setOk(true);
      } catch (error) {
        console.error("StudentGate verification error:", error);
        router.replace("/auth");
      } finally {
        setLoading(false);
      }
    };
    
    verifyStudent();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">Verifying access...</p>
      </div>
    );
  }

  if (!ok) return null;
  return <>{children}</>;
}

