-- Field Tools shows each COR from pending through approved or rejected.
-- A cleared rejection drops off the list. Amounts stay in the office.

create or replace function public.field_view_list_released_changes(
  p_caller_id uuid default null,
  p_session_token text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ft_profile uuid;
begin
  perform public.field_view_require_access(p_caller_id, p_session_token);
  v_ft_profile := public.field_tools_valid_session_profile_id(p_caller_id, p_session_token);

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', c.id,
        'project_id', c.project_id,
        'job_number', p.job_number,
        'job_name', p.job_name,
        'cor_number', c.cor_number,
        'description', c.description,
        'area', c.area,
        'co_number', case
          when c.outcome in ('approved', 'approved_as_noted') then btrim(c.co_number)
          else ''
        end,
        'kind', case
          when c.outcome in ('approved', 'approved_as_noted') then 'approved'
          when c.outcome in ('rejected', 'void') then 'rejected'
          else 'pending'
        end
      )
      order by p.job_number, c.cor_number
    )
    from public.change_order_requests c
    join public.projects p on p.id = c.project_id
    where (
      v_ft_profile is null
      or public.field_tools_profile_can_access_project(v_ft_profile, c.project_id)
    )
    and (
      coalesce(c.outcome, '') not in ('rejected', 'void')
      or c.stop_cleared_at is null
    )
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.field_view_list_released_changes(uuid, text) from public;
grant execute on function public.field_view_list_released_changes(uuid, text) to anon, authenticated;
