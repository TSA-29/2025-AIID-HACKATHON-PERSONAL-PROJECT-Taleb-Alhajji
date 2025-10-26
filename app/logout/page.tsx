"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";

// Force dynamic rendering for authenticated pages
export const dynamic = 'force-dynamic';

export default function LogoutPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const supabase = createClient();
        // ✅ Correct way to sign out on the client
        const { error } = await supabase.auth.signOut();
        if (error) throw error;

        // (Optional) clear any local app state you keep
        // localStorage.removeItem("whatever_you_store");

        router.replace("/auth");
      } catch (e: any) {
        console.error("Logout error:", e);
        setError(e?.message || "Failed to log out.");
      }
    })();
  }, [router]);

  return (
    <div className="p-6 text-center">
      {error ? <div className="text-red-600">{error}</div> : "Signing you out…"}
    </div>
  );
}
