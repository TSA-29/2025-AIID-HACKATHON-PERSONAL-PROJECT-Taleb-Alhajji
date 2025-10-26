"use client";

import { createBrowserClient } from "@supabase/ssr";

export type Profile = {
  id: string;
  role: 'teacher' | 'student';
  display_name: string | null;
  created_at: string;
};

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  
  // During build time prerendering, env vars might not be available
  // Return a dummy client that won't be used
  if (!url || !key) {
    if (typeof window === 'undefined') {
      // Server-side during build - return dummy client
      return null as any;
    }
    throw new Error('Supabase URL and API key are required');
  }
  
  return createBrowserClient(url, key);
}

/**
 * Client-side helper to fetch the current user's profile.
 * Returns null if not authenticated or profile doesn't exist.
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = createClient();
  
  // Get current user
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    return null;
  }
  
  // Fetch profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  
  if (profileError || !profile) {
    return null;
  }
  
  return profile as Profile;
}

/**
 * Client-side helper to ensure a profile exists for the current user.
 * Creates one if it doesn't exist.
 * Returns the profile or null if not authenticated.
 */
export async function ensureProfileExists(role: 'teacher' | 'student' = 'student', displayName?: string): Promise<Profile | null> {
  const supabase = createClient();
  
  // Get current user
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  if (authError || !user) {
    return null;
  }
  
  // Try to fetch existing profile
  let { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  
  // If profile doesn't exist, create it
  if (profileError && profileError.code === 'PGRST116') {
    const { data: newProfile, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        role,
        display_name: displayName || user.email?.split('@')[0] || 'User',
      })
      .select()
      .single();
    
    if (insertError) {
      console.error('Failed to create profile:', insertError);
      return null;
    }
    
    profile = newProfile;
  }
  
  return profile as Profile;
}

/**
 * Client-side helper for signing up a new user.
 */
export async function signUp(email: string, password: string, role: 'teacher' | 'student', displayName: string) {
  const supabase = createClient();
  
  return await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        role,
        display_name: displayName,
      },
    },
  });
}

/**
 * Client-side helper for signing in.
 */
export async function signIn(email: string, password: string) {
  const supabase = createClient();
  
  return await supabase.auth.signInWithPassword({
    email,
    password,
  });
}
