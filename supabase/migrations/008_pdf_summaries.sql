-- Create pdf_summaries table for AI document summarization feature
-- This table stores uploaded documents and their AI-generated summaries

create table if not exists public.pdf_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null,
  file_name text not null,
  title text,
  model text,
  prompt text,
  summary text,
  status text not null default 'pending' check (status in ('pending', 'done', 'error')),
  error_message text,
  tokens_used integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add indexes for better query performance
create index if not exists idx_pdf_summaries_user_id on public.pdf_summaries(user_id);
create index if not exists idx_pdf_summaries_status on public.pdf_summaries(status);
create index if not exists idx_pdf_summaries_created_at on public.pdf_summaries(created_at desc);

-- Enable Row Level Security
alter table public.pdf_summaries enable row level security;

-- Create RLS policies
-- Users can only see their own documents
create policy "Users can view own pdf_summaries"
  on public.pdf_summaries
  for select
  using (auth.uid() = user_id);

-- Users can insert their own documents
create policy "Users can insert own pdf_summaries"
  on public.pdf_summaries
  for insert
  with check (auth.uid() = user_id);

-- Users can update their own documents
create policy "Users can update own pdf_summaries"
  on public.pdf_summaries
  for update
  using (auth.uid() = user_id);

-- Users can delete their own documents
create policy "Users can delete own pdf_summaries"
  on public.pdf_summaries
  for delete
  using (auth.uid() = user_id);

-- Create updated_at trigger
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger set_pdf_summaries_updated_at
  before update on public.pdf_summaries
  for each row
  execute function public.handle_updated_at();

-- Grant permissions
grant usage on schema public to authenticated;
grant all on public.pdf_summaries to authenticated;

