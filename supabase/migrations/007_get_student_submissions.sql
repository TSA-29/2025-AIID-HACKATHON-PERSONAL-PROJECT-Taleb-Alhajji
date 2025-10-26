-- Add RPC function to get student submissions with proper student details
-- This function joins run_submissions with profiles and auth.users to get complete student information

create or replace function public.get_student_submissions(p_run_id uuid)
returns table (
  submission_id uuid,
  student_id uuid,
  student_display_name text,
  student_email text,
  answers jsonb,
  result jsonb,
  feedback jsonb,
  created_at timestamptz
) language plpgsql security definer as $$
begin
  return query
  select 
    rs.id as submission_id,
    rs.student_id,
    p.display_name as student_display_name,
    u.email as student_email,
    rs.answers,
    rs.result,
    rs.feedback,
    rs.created_at
  from public.run_submissions rs
  inner join public.profiles p on p.id = rs.student_id
  inner join auth.users u on u.id = rs.student_id
  where rs.run_id = p_run_id
  order by rs.created_at desc;
end $$;

-- Grant execute permission to authenticated users
grant execute on function public.get_student_submissions(uuid) to authenticated;