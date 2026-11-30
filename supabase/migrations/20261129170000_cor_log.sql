-- Office change-order request log. Field Tools never reads this table.
-- A field session only receives released rows through field_view_list_released_changes:
-- an approved request with a CO number, or a rejected/void request until the stop is cleared.

create table public.change_order_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  sequence integer not null,
  cor_number text not null,
  description text not null default '',
  area text not null default '',
  amount_requested numeric(12, 2),
  date_sent date,
  where_it_sits text not null default 'pricing',
  outcome text,
  co_number text not null default '',
  approved_amount numeric(12, 2),
  approval_date date,
  stop_cleared_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint change_order_requests_sequence_range check (sequence between 1 and 999),
  constraint change_order_requests_number_matches_sequence check (
    cor_number = 'COR' || lpad(sequence::text, 3, '0')
  ),
  constraint change_order_requests_stage_check check (
    where_it_sits in ('pricing', 'with_gc', 'with_owner', 'decided')
  ),
  constraint change_order_requests_outcome_check check (
    outcome is null or outcome in ('approved', 'approved_as_noted', 'rejected', 'void')
  ),
  constraint change_order_requests_outcome_when_decided check (
    (where_it_sits <> 'decided' and outcome is null)
    or (where_it_sits = 'decided' and outcome is not null)
  ),
  constraint change_order_requests_co_only_when_approved check (
    coalesce(outcome, '') in ('approved', 'approved_as_noted')
    or btrim(co_number) = ''
  ),
  constraint change_order_requests_approved_amount_when_approved check (
    coalesce(outcome, '') in ('approved', 'approved_as_noted')
    or approved_amount is null
  ),
  constraint change_order_requests_approval_date_when_approved check (
    coalesce(outcome, '') in ('approved', 'approved_as_noted')
    or approval_date is null
  ),
  constraint change_order_requests_stop_clear_when_closed check (
    stop_cleared_at is null
    or coalesce(outcome, '') in ('rejected', 'void')
  ),
  constraint change_order_requests_project_sequence_key unique (project_id, sequence)
);

create index change_order_requests_project_idx
  on public.change_order_requests (project_id, sequence);

comment on table public.change_order_requests is
  'Office COR log. Field Tools sees a row only after approval with a CO number, or as a stop when rejected or void.';

drop trigger if exists change_order_requests_updated_at on public.change_order_requests;
create trigger change_order_requests_updated_at
  before update on public.change_order_requests
  for each row execute function public.set_updated_at();

alter table public.change_order_requests enable row level security;

drop policy if exists "change_order_requests_select" on public.change_order_requests;
create policy "change_order_requests_select" on public.change_order_requests
  for select to authenticated
  using ((select public.is_approved_user()));

drop policy if exists "change_order_requests_insert" on public.change_order_requests;
create policy "change_order_requests_insert" on public.change_order_requests
  for insert to authenticated
  with check ((select public.is_approved_user()));

drop policy if exists "change_order_requests_update" on public.change_order_requests;
create policy "change_order_requests_update" on public.change_order_requests
  for update to authenticated
  using ((select public.is_approved_user()))
  with check ((select public.is_approved_user()));

drop policy if exists "change_order_requests_delete" on public.change_order_requests;
create policy "change_order_requests_delete" on public.change_order_requests
  for delete to authenticated
  using ((select public.is_approved_user()));

revoke all on table public.change_order_requests from public, anon;
grant select, insert, update, delete on table public.change_order_requests to authenticated;
revoke truncate, trigger, references on table public.change_order_requests from authenticated;
grant select, insert, update, delete on table public.change_order_requests to service_role;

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
          when c.outcome in ('approved', 'approved_as_noted') then 'proceed'
          else 'stop'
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
      (
        c.where_it_sits = 'decided'
        and c.outcome in ('approved', 'approved_as_noted')
        and btrim(c.co_number) <> ''
      )
      or (
        c.where_it_sits = 'decided'
        and c.outcome in ('rejected', 'void')
        and c.stop_cleared_at is null
      )
    )
  ), '[]'::jsonb);
end;
$$;

create or replace function public.field_view_clear_change_stop(
  p_id uuid,
  p_caller_id uuid default null,
  p_session_token text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ft_profile uuid;
  v_row public.change_order_requests%rowtype;
begin
  perform public.field_view_require_access(p_caller_id, p_session_token);
  v_ft_profile := public.field_tools_valid_session_profile_id(p_caller_id, p_session_token);

  select * into v_row from public.change_order_requests where id = p_id;
  if not found
    or coalesce(v_row.outcome, '') not in ('rejected', 'void')
    or v_row.stop_cleared_at is not null
    or (
      v_ft_profile is not null
      and not public.field_tools_profile_can_access_project(v_ft_profile, v_row.project_id)
    )
  then
    raise exception 'This change is not a stop' using errcode = 'P0001';
  end if;

  update public.change_order_requests
  set stop_cleared_at = now()
  where id = p_id;

  insert into public.project_activity (project_id, user_id, user_name, action, summary)
  values (
    v_row.project_id,
    null,
    'Field Tools',
    'cor_log_updated',
    v_row.cor_number || ' stop cleared in Field Tools'
  );
end;
$$;

revoke all on function public.field_view_list_released_changes(uuid, text) from public;
revoke all on function public.field_view_clear_change_stop(uuid, uuid, text) from public;
grant execute on function public.field_view_list_released_changes(uuid, text) to anon, authenticated;
grant execute on function public.field_view_clear_change_stop(uuid, uuid, text) to anon, authenticated;
