-- GenInterLearnAI: Classroom support for Teacher-created learning environments
-- This migration adds tables for teacher-owned classrooms and student enrollments
-- Run this migration in Supabase SQL Editor

-- A. classrooms table (owned by teacher)
create table if not exists public.classrooms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  join_code text not null unique,        -- short code, e.g., 6-8 chars
  created_at timestamptz not null default now()
);

-- B. classroom_members table (student enrollments)
create table if not exists public.classroom_members (
  classroom_id uuid not null references public.classrooms(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (classroom_id, student_id)
);

-- Indexes
create index if not exists idx_classrooms_teacher on public.classrooms(teacher_id);
create index if not exists idx_classrooms_join_code on public.classrooms(join_code);
create index if not exists idx_members_student on public.classroom_members(student_id);

-- Enable RLS
alter table public.classrooms enable row level security;
alter table public.classroom_members enable row level security;

-- RLS: classrooms - teacher can manage own classrooms
drop policy if exists "teacher can manage own classrooms" on public.classrooms;
create policy "teacher can manage own classrooms" on public.classrooms
for all using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());

-- RLS: classrooms - students can read classrooms they joined
drop policy if exists "student can read joined classrooms" on public.classrooms;
create policy "student can read joined classrooms" on public.classrooms
for select using (
  exists (select 1 from public.classroom_members m
          where m.classroom_id = classrooms.id and m.student_id = auth.uid())
);

-- RLS: classroom_members - students can manage own membership
drop policy if exists "student can manage own membership" on public.classroom_members;
create policy "student can manage own membership" on public.classroom_members
for all using (student_id = auth.uid()) with check (student_id = auth.uid());

-- RLS: classroom_members - teachers can read memberships for own classes
-- Using security definer function to avoid circular RLS dependency
create or replace function public.is_classroom_teacher(classroom_uuid uuid)
returns boolean language plpgsql security definer as $$
begin
  return exists (
    select 1 from public.classrooms
    where id = classroom_uuid and teacher_id = auth.uid()
  );
end $$;

drop policy if exists "teacher can read memberships for own classes" on public.classroom_members;
create policy "teacher can read memberships for own classes" on public.classroom_members
for select using (public.is_classroom_teacher(classroom_id));

-- Helper: join code generation happens on the app side; DB enforces uniqueness.

