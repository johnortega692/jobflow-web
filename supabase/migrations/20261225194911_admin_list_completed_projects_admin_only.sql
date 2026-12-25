-- Completed-project list is admin-only, same as permanent delete.

create or replace function public.admin_list_completed_projects()
returns table (
  id uuid,
  job_number text,
  job_name text,
  marked_done_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'Admin required';
  end if;

  return query
  select p.id, p.job_number, p.job_name, s.marked_done_at
  from public.projects p
  join public.manpower_project_status s on s.project_id = p.id and s.is_done = true
  order by s.marked_done_at desc nulls last, p.job_number;
end;
$$;

revoke execute on function public.admin_list_completed_projects() from public, anon;
grant execute on function public.admin_list_completed_projects() to authenticated, service_role;

notify pgrst, 'reload schema';
