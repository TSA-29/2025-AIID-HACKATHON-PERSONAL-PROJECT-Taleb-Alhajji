-- GenInterLearnAI: Classroom runs for teacher-led sessions
-- This migration adds tables for classroom runs (teacher-led sessions) and associated questions
-- Run this migration in Supabase SQL Editor

-- A. classroom_runs table (teacher-led session instances)
create table if not exists public.classroom_runs (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  topic text not null,
  status text not null check (status in ('active', 'completed', 'cancelled')) default 'active',
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- B. run_questions table (generated questions for each run)
create table if not exists public.run_questions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.classroom_runs(id) on delete cascade,
  question_data jsonb not null,  -- { blocks: [...] } structure
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_runs_classroom on public.classroom_runs(classroom_id);
create index if not exists idx_runs_status on public.classroom_runs(status);
create index if not exists idx_run_questions_run on public.run_questions(run_id);

-- Enable RLS
alter table public.classroom_runs enable row level security;
alter table public.run_questions enable row level security;

-- RLS: classroom_runs - teachers can manage runs for their own classrooms
drop policy if exists "teacher can manage runs for own classrooms" on public.classroom_runs;
create policy "teacher can manage runs for own classrooms" on public.classroom_runs
for all using (
  exists (select 1 from public.classrooms c
          where c.id = classroom_runs.classroom_id and c.teacher_id = auth.uid())
) with check (
  exists (select 1 from public.classrooms c
          where c.id = classroom_runs.classroom_id and c.teacher_id = auth.uid())
);

-- RLS: classroom_runs - students can read runs for classrooms they're in
drop policy if exists "student can read runs for joined classrooms" on public.classroom_runs;
create policy "student can read runs for joined classrooms" on public.classroom_runs
for select using (
  exists (select 1 from public.classroom_members m
          where m.classroom_id = classroom_runs.classroom_id and m.student_id = auth.uid())
);

-- RLS: run_questions - teachers can manage questions for their runs
drop policy if exists "teacher can manage run questions" on public.run_questions;
create policy "teacher can manage run questions" on public.run_questions
for all using (
  exists (
    select 1 from public.classroom_runs r
    inner join public.classrooms c on c.id = r.classroom_id
    where r.id = run_questions.run_id and c.teacher_id = auth.uid()
  )
) with check (
  exists (
    select 1 from public.classroom_runs r
    inner join public.classrooms c on c.id = r.classroom_id
    where r.id = run_questions.run_id and c.teacher_id = auth.uid()
  )
);

-- RLS: run_questions - students can read questions for runs in their classrooms
drop policy if exists "student can read run questions" on public.run_questions;
create policy "student can read run questions" on public.run_questions
for select using (
  exists (
    select 1 from public.classroom_runs r
    inner join public.classroom_members m on m.classroom_id = r.classroom_id
    where r.id = run_questions.run_id and m.student_id = auth.uid()
  )
);

-- Trigger to keep updated_at fresh for run_questions
drop trigger if exists trg_run_questions_touch on public.run_questions;
create trigger trg_run_questions_touch
before update on public.run_questions
for each row execute procedure public.touch_updated_at();

-- Done.

