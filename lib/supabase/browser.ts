"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Singleton Supabase client for browser/client components
 * Use this in React components for real-time subscriptions and client-side queries
 */
export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

