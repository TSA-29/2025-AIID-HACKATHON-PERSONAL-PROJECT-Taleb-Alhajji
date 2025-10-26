-- Add RPC function to get classroom members with student details
-- This resolves the "structure of query does not match function result type" error

create or replace function public.get_classroom_members(p_classroom_id uuid)
returns table (
  student_id uuid,
  display_name text,
  email text,
  joined_at timestamptz
) language plpgsql security definer as $$
begin
  return query
  select 
    cm.student_id,
    p.display_name,
    u.email,
    cm.joined_at
  from public.classroom_members cm
  inner join public.profiles p on p.id = cm.student_id
  inner join auth.users u on u.id = cm.student_id
  where cm.classroom_id = p_classroom_id
  order by cm.joined_at desc;
end $$;

-- Grant execute permission to authenticated users
grant execute on function public.get_classroom_members(uuid) to authenticated;

