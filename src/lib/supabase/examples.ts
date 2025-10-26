/**
 * Usage examples for Supabase integration in GenInterLearnAI
 * 
 * This file demonstrates common patterns for working with the database.
 * These are examples - adapt them to your specific needs.
 */

import { createBrowserClient } from './client';
import type { SessionInsert, SessionUpdate, SessionWithProfiles } from './types';

// ============================================================================
// Example 1: Create a new learning session (student)
// ============================================================================

export async function createLearningSession(
  studentId: string,
  topic: string,
  plan?: any
) {
  const supabase = createBrowserClient();
  
  const newSession: SessionInsert = {
    student_id: studentId,
    topic,
    plan,
    progress: { currentBlock: 0, attempts: [] },
  };
  
  const { data, error } = await supabase
    .from('sessions')
    .insert(newSession)
    .select()
    .single();
  
  if (error) {
    console.error('Failed to create session:', error);
    return null;
  }
  
  return data;
}

// ============================================================================
// Example 2: Fetch sessions for a student
// ============================================================================

export async function getStudentSessions(studentId: string) {
  const supabase = createBrowserClient();
  
  // Using explicit foreign key mapping to avoid PostgREST ambiguity
  const { data, error } = await supabase
    .from('sessions')
    .select(`
      id,
      topic,
      plan,
      progress,
      result,
      created_at,
      updated_at,
      student:student_id(id, role, display_name),
      teacher:teacher_id(id, role, display_name)
    `)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Failed to fetch sessions:', error);
    return [];
  }
  
  return data as unknown as SessionWithProfiles[];
}

// ============================================================================
// Example 3: Fetch sessions assigned to a teacher
// ============================================================================

export async function getTeacherSessions(teacherId: string) {
  const supabase = createBrowserClient();
  
  const { data, error } = await supabase
    .from('sessions')
    .select(`
      id,
      topic,
      plan,
      progress,
      result,
      created_at,
      updated_at,
      student:student_id(id, role, display_name),
      teacher:teacher_id(id, role, display_name)
    `)
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Failed to fetch teacher sessions:', error);
    return [];
  }
  
  return data as unknown as SessionWithProfiles[];
}

// ============================================================================
// Example 4: Update session progress
// ============================================================================

export async function updateSessionProgress(
  sessionId: string,
  progress: any
) {
  const supabase = createBrowserClient();
  
  const update: SessionUpdate = { progress };
  
  const { data, error } = await supabase
    .from('sessions')
    .update(update)
    .eq('id', sessionId)
    .select()
    .single();
  
  if (error) {
    console.error('Failed to update session progress:', error);
    return null;
  }
  
  return data;
}

// ============================================================================
// Example 5: Assign a teacher to a session
// ============================================================================

export async function assignTeacherToSession(
  sessionId: string,
  teacherId: string
) {
  const supabase = createBrowserClient();
  
  const { data, error } = await supabase
    .from('sessions')
    .update({ teacher_id: teacherId })
    .eq('id', sessionId)
    .select()
    .single();
  
  if (error) {
    console.error('Failed to assign teacher:', error);
    return null;
  }
  
  return data;
}

// ============================================================================
// Example 6: Get session by ID with profile details
// ============================================================================

export async function getSessionById(sessionId: string) {
  const supabase = createBrowserClient();
  
  const { data, error } = await supabase
    .from('sessions')
    .select(`
      id,
      topic,
      plan,
      progress,
      result,
      created_at,
      updated_at,
      student:student_id(id, role, display_name),
      teacher:teacher_id(id, role, display_name)
    `)
    .eq('id', sessionId)
    .single();
  
  if (error) {
    console.error('Failed to fetch session:', error);
    return null;
  }
  
  return data as unknown as SessionWithProfiles;
}

// ============================================================================
// Example 7: Update session result (when session completes)
// ============================================================================

export async function updateSessionResult(
  sessionId: string,
  result: any
) {
  const supabase = createBrowserClient();
  
  const { data, error } = await supabase
    .from('sessions')
    .update({ result })
    .eq('id', sessionId)
    .select()
    .single();
  
  if (error) {
    console.error('Failed to update session result:', error);
    return null;
  }
  
  return data;
}

// ============================================================================
// Example 8: Real-time subscription to session updates
// ============================================================================

export function subscribeToSession(
  sessionId: string,
  onUpdate: (session: any) => void
) {
  const supabase = createBrowserClient();
  
  const channel = supabase
    .channel(`session:${sessionId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'sessions',
        filter: `id=eq.${sessionId}`,
      },
      (payload) => {
        onUpdate(payload.new);
      }
    )
    .subscribe();
  
  // Return unsubscribe function
  return () => {
    supabase.removeChannel(channel);
  };
}

