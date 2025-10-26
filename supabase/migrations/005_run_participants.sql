-- GenInterLearnAI: Run participants table for student submissions
-- This migration adds the run_participants table for storing student answers and scores
-- Run this migration in Supabase SQL Editor

-- Create run_participants table for storing student answers
create table if not exists public.run_participants (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.classroom_runs(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb,                   -- Student answers array
  submitted_at timestamptz not null default now(),
  score_stars integer default 0,   -- 0-10 score
  feedback jsonb,                  -- {strengths: [], weaknesses: []}
  resources jsonb,                 -- [{title, url}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  
  unique(run_id, student_id)       -- One submission per student per run
);

-- Indexes
create index if not exists idx_run_participants_run on public.run_participants(run_id);
create index if not exists idx_run_participants_student on public.run_participants(student_id);

-- Enable RLS
alter table public.run_participants enable row level security;

-- RLS policies
drop policy if exists "students can manage own run participants" on public.run_participants;
create policy "students can manage own run participants" on public.run_participants
for all using (
  student_id = auth.uid()
) with check (
  student_id = auth.uid()
);

drop policy if exists "teachers can read run participants for their classrooms" on public.run_participants;
create policy "teachers can read run participants for their classrooms" on public.run_participants
for select using (
  exists (
    select 1 from public.classroom_runs r
    inner join public.classrooms c on c.id = r.classroom_id
    where r.id = run_participants.run_id and c.teacher_id = auth.uid()
  )
);

-- Trigger to keep updated_at fresh
drop trigger if exists trg_run_participants_touch on public.run_participants;
create trigger trg_run_participants_touch
before update on public.run_participants
for each row execute procedure public.touch_updated_at();

-- Done.