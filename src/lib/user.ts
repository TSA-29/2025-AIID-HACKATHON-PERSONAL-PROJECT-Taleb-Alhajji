/**
 * User types for GenInterLearnAI (Teacher/Student only)
 * 
 * This module defines user roles and types that align with Supabase profiles.
 * Users are now authenticated via Supabase Auth, and profile data comes from public.profiles table.
 * 
 * Legacy localStorage functions remain for backward compatibility but should be
 * replaced with Supabase client calls in new code.
 */

export type UserRole = "teacher" | "student";

/** User type aligned with Supabase profiles table */
export type User = { 
  id: string;           // UUID from auth.users
  name: string;         // display_name from profiles
  role: UserRole;       // role from profiles ('teacher' | 'student')
  email?: string;       // from auth.users.email
};

/** 
 * Profile type matching public.profiles table schema
 * Use this when working directly with Supabase queries
 */
export type Profile = {
  id: string;
  role: UserRole;
  display_name: string | null;
  created_at: string;
};

/**
 * Convert Supabase Profile to User type
 */
export function profileToUser(profile: Profile, email?: string): User {
  return {
    id: profile.id,
    name: profile.display_name || email?.split('@')[0] || 'User',
    role: profile.role,
    email,
  };
}

// ============================================================================
// LEGACY: localStorage-based user management (for backward compatibility)
// These will be deprecated once all auth flows migrate to Supabase
// ============================================================================

export function getUser(): User | null {
  try { 
    return JSON.parse(localStorage.getItem("user") || "null"); 
  } catch { 
    return null; 
  }
}

export function setUser(u: User) {
  localStorage.setItem("user", JSON.stringify(u));
}

export function clearUser() {
  localStorage.removeItem("user");
}

/** Build a stable user id based on role + identifier (email or name). */
export function makeStableId(role: UserRole, identifier?: string) {
  const ident = (identifier || "").trim().toLowerCase();
  if (role === "teacher" && ident) return `teacher:${ident}`;      // email-based
  if (role === "student" && ident) return `student:${ident}`;      // name-based
  return `student:${crypto.randomUUID()}`;                         // fallback to student with random ID
}

/** For places that need *some* user even if none was set */
export function ensureUser(): User {
  const u = getUser();
  if (u) return u;
  // Default to student if no user found
  const defaultUser: User = { id: makeStableId("student"), name: "Student", role: "student" };
  setUser(defaultUser);
  return defaultUser;
}