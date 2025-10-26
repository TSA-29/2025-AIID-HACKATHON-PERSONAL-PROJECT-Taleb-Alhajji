/**
 * Server-side Supabase client for GenInterLearnAI (Teacher/Student only)
 * 
 * This module provides:
 * - Server-side Supabase client creation using cookies
 * - getProfile() helper to fetch the current user's profile from public.profiles
 * 
 * Usage in Server Components or Route Handlers:
 *   const supabase = createServerClient();
 *   const profile = await getProfile();
 */

import { createServerClient as createSupabaseServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export type Profile = {
  id: string;
  role: 'teacher' | 'student';
  display_name: string | null;
  created_at: string;
};

/**
 * Creates a Supabase client for server-side operations.
 * Uses Next.js cookies for authentication state.
 */
export async function createServerClient() {
  const cookieStore = await cookies();

  return createSupabaseServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  );
}

/**
 * Fetches the current user's profile from public.profiles.
 * Returns null if not authenticated or profile doesn't exist.
 * 
 * Note: The auth trigger should auto-create profiles on signup,
 * but this handles the edge case where it doesn't exist yet.
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createServerClient();
  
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
 * Ensures a profile exists for the current user.
 * Creates one if it doesn't exist (fallback to auto-creation trigger).
 * Returns the profile or null if not authenticated.
 */
export async function ensureProfile(role: 'teacher' | 'student' = 'student', displayName?: string): Promise<Profile | null> {
  const supabase = await createServerClient();
  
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
 * Gets the current authenticated user's ID.
 * Returns null if not authenticated.
 */
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return null;
  }
  
  return user.id;
}

/**
 * Generates a unique join code for classroom creation.
 * Format: 6-8 uppercase alphanumeric characters.
 * Returns a random base36 string (letters + numbers).
 */
export function generateJoinCode(length: number = 6): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return code;
}

