-- GenInterLearnAI: Teacher/Student-only schema with explicit foreign keys
-- Run this migration in Supabase SQL Editor

-- A. profiles table
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('teacher','student')),
  display_name text,
  created_at timestamptz not null default now()
);

-- B. sessions table (solo learning runs)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete set null,
  topic text not null,
  plan jsonb,                 -- from /api/plan
  progress jsonb,             -- current position, attempts, etc.
  result jsonb,               -- final summary/metrics
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Explicit, named foreign keys to avoid PostgREST ambiguity:
alter table public.sessions
  add constraint fk_sessions_student
  foreign key (student_id) references public.profiles (id) on delete cascade;

alter table public.sessions
  add constraint fk_sessions_teacher
  foreign key (teacher_id) references public.profiles (id) on delete set null;

-- Helpful indexes
create index if not exists idx_sessions_student on public.sessions(student_id);
create index if not exists idx_sessions_teacher on public.sessions(teacher_id);

-- C. RLS (Row Level Security)
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;

-- Policies: profiles
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
for select using (auth.uid() = id);

drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
for update using (auth.uid() = id);

-- Policies: sessions
drop policy if exists "student can read own sessions" on public.sessions;
create policy "student can read own sessions" on public.sessions
for select using (student_id = auth.uid());

drop policy if exists "student can insert own session" on public.sessions;
create policy "student can insert own session" on public.sessions
for insert with check (student_id = auth.uid());

drop policy if exists "student can update own session" on public.sessions;
create policy "student can update own session" on public.sessions
for update using (student_id = auth.uid());

-- Teacher read: allow read when teacher_id matches
drop policy if exists "teacher can read assigned sessions" on public.sessions;
create policy "teacher can read assigned sessions" on public.sessions
for select using (teacher_id = auth.uid());

-- D. Trigger to keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists trg_sessions_touch on public.sessions;
create trigger trg_sessions_touch
before update on public.sessions
for each row execute procedure public.touch_updated_at();

-- E. Profile provisioning on signup
-- Add an auth trigger to create a default profile with 'student' role unless specified.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, role, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'role','student'), new.raw_user_meta_data->>'display_name');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Done.

