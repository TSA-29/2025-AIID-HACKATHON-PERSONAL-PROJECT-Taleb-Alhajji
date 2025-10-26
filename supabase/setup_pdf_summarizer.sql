-- ============================================
-- PDF SUMMARIZER SETUP SQL
-- Run this in your Supabase SQL Editor
-- ============================================

-- 1. Create pdf_summaries table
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

-- 2. Add indexes for better query performance
create index if not exists idx_pdf_summaries_user_id on public.pdf_summaries(user_id);
create index if not exists idx_pdf_summaries_status on public.pdf_summaries(status);
create index if not exists idx_pdf_summaries_created_at on public.pdf_summaries(created_at desc);

-- 3. Enable Row Level Security
alter table public.pdf_summaries enable row level security;

-- 4. Create RLS policies
drop policy if exists "Users can view own pdf_summaries" on public.pdf_summaries;
create policy "Users can view own pdf_summaries"
  on public.pdf_summaries
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own pdf_summaries" on public.pdf_summaries;
create policy "Users can insert own pdf_summaries"
  on public.pdf_summaries
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own pdf_summaries" on public.pdf_summaries;
create policy "Users can update own pdf_summaries"
  on public.pdf_summaries
  for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own pdf_summaries" on public.pdf_summaries;
create policy "Users can delete own pdf_summaries"
  on public.pdf_summaries
  for delete
  using (auth.uid() = user_id);

-- 5. Create updated_at trigger function
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- 6. Create trigger
drop trigger if exists set_pdf_summaries_updated_at on public.pdf_summaries;
create trigger set_pdf_summaries_updated_at
  before update on public.pdf_summaries
  for each row
  execute function public.handle_updated_at();

-- 7. Grant permissions
grant usage on schema public to authenticated;
grant all on public.pdf_summaries to authenticated;

-- 8. Create storage bucket for PDFs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pdfs',
  'pdfs',
  false,
  52428800, -- 50MB limit
  array['application/pdf', 'text/plain']
)
on conflict (id) do nothing;

-- 9. Create storage policies for the pdfs bucket
-- Users can upload their own files
create policy "Users can upload own files"
  on storage.objects
  for insert
  with check (
    bucket_id = 'pdfs' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can view their own files
create policy "Users can view own files"
  on storage.objects
  for select
  using (
    bucket_id = 'pdfs' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can delete their own files
create policy "Users can delete own files"
  on storage.objects
  for delete
  using (
    bucket_id = 'pdfs' 
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Done!
select 'PDF Summarizer setup complete! ✅' as status;

