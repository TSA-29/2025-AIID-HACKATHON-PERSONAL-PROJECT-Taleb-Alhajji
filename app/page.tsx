"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getUser } from "@/src/lib/user";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const u = getUser();
    if (!u) {
      router.replace("/auth");
      return;
    }
    
    // Redirect based on role
    if (u.role === "teacher") {
      router.replace("/teacher/dashboard");
    } else {
      router.replace("/student");
    }
  }, [router]);

  // Show loading while redirecting
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-gray-700">Redirecting...</h1>
      </div>
    </div>
  );
}
