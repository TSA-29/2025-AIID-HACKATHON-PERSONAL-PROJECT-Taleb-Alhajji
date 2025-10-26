/**
 * Database types for GenInterLearnAI Supabase schema
 * 
 * These types match the database schema defined in supabase/migrations/001_initial_schema.sql
 */

export type UserRole = 'teacher' | 'student';

/**
 * Profile from public.profiles table
 */
export interface Profile {
  id: string;                    // UUID from auth.users
  role: UserRole;
  display_name: string | null;
  created_at: string;
}

/**
 * Session from public.sessions table
 */
export interface Session {
  id: string;                    // UUID
  student_id: string;            // UUID reference to profiles
  teacher_id: string | null;     // UUID reference to profiles (nullable)
  topic: string;
  plan: any | null;              // JSONB - structure from /api/plan
  progress: any | null;          // JSONB - current position, attempts, etc.
  result: any | null;            // JSONB - final summary/metrics
  created_at: string;
  updated_at: string;
}

/**
 * Session with joined profile data
 * Use when querying with explicit foreign key mapping:
 * 
 * Example:
 * ```typescript
 * const { data } = await supabase
 *   .from('sessions')
 *   .select('*, student:student_id(*), teacher:teacher_id(*)')
 * ```
 */
export interface SessionWithProfiles extends Session {
  student: Profile;
  teacher: Profile | null;
}

/**
 * Helper type for session creation
 */
export type SessionInsert = {
  student_id: string;
  teacher_id?: string | null;
  topic: string;
  plan?: any;
  progress?: any;
  result?: any;
};

/**
 * Helper type for session updates
 */
export type SessionUpdate = Partial<{
  teacher_id: string | null;
  topic: string;
  plan: any;
  progress: any;
  result: any;
}>;

/**
 * Classroom from public.classrooms table
 * Teacher-created learning environment for students
 */
export interface Classroom {
  id: string;                    // UUID
  teacher_id: string;            // UUID reference to profiles
  name: string;                  // Classroom name/topic
  join_code: string;             // Short unique code (6-8 chars)
  created_at: string;
}

/**
 * Classroom member from public.classroom_members table
 * Represents student enrollment in a classroom
 */
export interface ClassroomMember {
  classroom_id: string;          // UUID reference to classrooms
  student_id: string;            // UUID reference to profiles
  joined_at: string;
}

/**
 * Classroom with teacher profile
 */
export interface ClassroomWithTeacher extends Classroom {
  teacher: Profile;
}

/**
 * Classroom member with student profile
 */
export interface ClassroomMemberWithProfile extends ClassroomMember {
  student: Profile;
}

/**
 * Helper type for classroom creation
 */
export type ClassroomInsert = {
  teacher_id: string;
  name: string;
  join_code: string;
};

/**
 * Classroom run from public.classroom_runs table
 * Represents a teacher-led session instance
 */
export interface ClassroomRun {
  id: string;                    // UUID
  classroom_id: string;          // UUID reference to classrooms
  topic: string;                 // Session topic
  status: 'active' | 'completed' | 'cancelled';
  created_at: string;
  completed_at: string | null;
}

/**
 * Run questions from public.run_questions table
 * Stores generated questions for a classroom run
 */
export interface RunQuestions {
  id: string;                    // UUID
  run_id: string;                // UUID reference to classroom_runs
  question_data: any;            // JSONB - { blocks: [...] } structure
  created_at: string;
  updated_at: string;
}

/**
 * Helper type for classroom run creation
 */
export type ClassroomRunInsert = {
  classroom_id: string;
  topic: string;
  status?: 'active' | 'completed' | 'cancelled';
};

/**
 * Helper type for run questions creation
 */
export type RunQuestionsInsert = {
  run_id: string;
  question_data: any;
};

/**
 * Example query using explicit foreign key mapping to avoid PostgREST ambiguity:
 * 
 * ```typescript
 * import { createBrowserClient } from './client';
 * import type { SessionWithProfiles } from './types';
 * 
 * const supabase = createBrowserClient();
 * 
 * // Fetch sessions with joined profiles
 * const { data, error } = await supabase
 *   .from('sessions')
 *   .select(`
 *     id,
 *     topic,
 *     plan,
 *     progress,
 *     result,
 *     created_at,
 *     updated_at,
 *     student:student_id(id, role, display_name),
 *     teacher:teacher_id(id, role, display_name)
 *   `)
 *   .order('created_at', { ascending: false });
 * 
 * // Type assertion
 * const sessions = data as unknown as SessionWithProfiles[];
 * ```
 */

