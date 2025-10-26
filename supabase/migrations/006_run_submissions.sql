-- GenInterLearnAI: Run submissions table for student quiz submissions
-- This migration adds the run_submissions table used by the quiz system
-- Run this migration in Supabase SQL Editor

-- Create run_submissions table for storing quiz submissions
create table if not exists public.run_submissions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.classroom_runs(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb,                   -- Student answers array
  result jsonb,                    -- {correct: number, total: number, details: [...]}
  feedback jsonb,                  -- AI-generated feedback
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  unique(run_id, student_id)       -- One submission per student per run
);

-- Indexes
create index if not exists idx_run_submissions_run on public.run_submissions(run_id);
create index if not exists idx_run_submissions_student on public.run_submissions(student_id);
create index if not exists idx_run_submissions_created on public.run_submissions(created_at desc);

-- Enable RLS
alter table public.run_submissions enable row level security;

-- RLS policies: students can manage their own submissions
drop policy if exists "students can manage own submissions" on public.run_submissions;
create policy "students can manage own submissions" on public.run_submissions
for all using (
  student_id = auth.uid()
) with check (
  student_id = auth.uid()
);

-- RLS policies: teachers can read submissions for their classroom runs
drop policy if exists "teachers can read submissions for their classrooms" on public.run_submissions;
create policy "teachers can read submissions for their classrooms" on public.run_submissions
for select using (
  exists (
    select 1 from public.classroom_runs r
    inner join public.classrooms c on c.id = r.classroom_id
    where r.id = run_submissions.run_id and c.teacher_id = auth.uid()
  )
);

-- Trigger to keep updated_at fresh
drop trigger if exists trg_run_submissions_touch on public.run_submissions;
create trigger trg_run_submissions_touch
before update on public.run_submissions
for each row execute procedure public.touch_updated_at();

-- Done.

