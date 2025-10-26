/**
 * API Route: POST /api/runs/start
 * 
 * Creates a new classroom run (teacher-led session) with status='active'
 * and a placeholder run_questions row.
 * 
 * Request body:
 * - classroomId: UUID of the classroom
 * - topic: string topic for the session
 * 
 * Response:
 * - { runId: UUID } on success
 * - { error: string } on failure with appropriate status code
 * 
 * Auth checks:
 * - Must be authenticated
 * - Must have profiles.role === 'teacher'
 * - Must own the classroom (classrooms.teacher_id === session.user.id)
 */

import { NextResponse } from 'next/server';
import { createServerClient } from '@/src/lib/supabase/server';
import { generateQuizV2 } from "@/lib/quizv2/generate";

export async function POST(req: Request) {
  try {
    const supabase = await createServerClient();
    const body = await req.json();
    const { classroomId, topic } = body ?? {};
    const rawCount = Number(body?.count ?? 5);
    const count = Math.max(1, Math.min(12, Number.isFinite(rawCount) ? rawCount : 5));

    // Validate input
    if (!classroomId || !topic || !topic.trim()) {
      return NextResponse.json(
        { error: 'classroomId and topic are required' },
        { status: 400 }
      );
    }

    // Check authentication
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    // Fetch user profile and verify teacher role
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: 'Profile not found' },
        { status: 401 }
      );
    }

    if (profile.role !== 'teacher') {
      return NextResponse.json(
        { error: 'Teacher role required' },
        { status: 403 }
      );
    }

    // Verify classroom ownership
    const { data: classroom, error: classroomError } = await supabase
      .from('classrooms')
      .select('id, teacher_id, name')
      .eq('id', classroomId)
      .single();

    if (classroomError || !classroom) {
      return NextResponse.json(
        { error: 'Classroom not found' },
        { status: 404 }
      );
    }

    if (classroom.teacher_id !== session.user.id) {
      return NextResponse.json(
        { error: 'Not classroom owner' },
        { status: 403 }
      );
    }

    // refuse if an active run already exists for this classroom
    const { data: existing } = await supabase
      .from('classroom_runs')
      .select('id')
      .eq('classroom_id', classroomId)
      .eq('status', 'active')
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: 'An active session already exists. End it before starting a new one.' },
        { status: 409 }
      );
    }

    // Create classroom run
    const { data: run, error: runError } = await supabase
      .from('classroom_runs')
      .insert({
        classroom_id: classroomId,
        topic: topic.trim(),
        status: 'active'
      })
      .select('id')
      .single();

    if (runError || !run) {
      console.error('Failed to create run:', runError);
      return NextResponse.json(
        { error: runError?.message || 'Failed to create run' },
        { status: 500 }
      );
    }

    // Generate quiz immediately (v2)
    let quiz = null;
    try {
      quiz = await generateQuizV2({ topic: topic.trim(), count });
    } catch (err) {
      console.error("Quiz generation failed:", err);
    }

    // Store the quiz JSON in run_questions
    const { error: rqErr } = await supabase
      .from("run_questions")
      .insert({ run_id: run.id, question_data: quiz });
    if (rqErr) {
      console.error("run_questions insert error:", rqErr);
    }

    return NextResponse.json({ runId: run.id }, { status: 200 });
  } catch (e: any) {
    console.error('StartRun error:', e);
    return NextResponse.json(
      { error: e?.message || 'Unexpected error' },
      { status: 500 }
    );
  }
}

