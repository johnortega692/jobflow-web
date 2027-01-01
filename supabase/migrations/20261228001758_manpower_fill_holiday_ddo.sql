-- Fill empty Dispatch cells for one Holiday or DDO date.
-- New functions only. Existing tables and functions are left alone.
-- The app sends the date, the status, and the week.
-- The server checks that the caller can edit, that the date is in that week,
-- and that each cell is still empty when it saves.
-- Each filled cell is written to the same crew change log as a normal edit.

create or replace function manpower_api.fill_holiday_ddo(
  p_token uuid,
  p_week_id uuid,
  p_date date,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  s public.manpower_supers;
  v_week public.manpower_weeks;
  v_status text := btrim(coalesce(p_status, ''));
  v_day text;
  v_offset integer;
  emp record;
  old_val text;
  filled_count integer := 0;
  skipped_count integer := 0;
  wrote boolean;
begin
  s := manpower_api.require_super(p_token);

  if p_week_id is null then
    raise exception 'WEEK_NOT_FOUND' using errcode = 'P0001';
  end if;

  if p_date is null then
    raise exception 'DATE_NOT_IN_WEEK' using errcode = 'P0001';
  end if;

  if v_status not in ('Holiday', 'DDO') then
    raise exception 'INVALID_FILL_STATUS' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.manpower_assignment_statuses st
    where st.active
      and st.name = v_status
  ) then
    raise exception 'FILL_STATUS_NOT_FOUND' using errcode = 'P0001';
  end if;

  select w.*
  into v_week
  from public.manpower_weeks w
  where w.id = p_week_id;

  if not found then
    raise exception 'WEEK_NOT_FOUND' using errcode = 'P0001';
  end if;

  v_offset := p_date - v_week.week_start;
  if v_offset < 0 or v_offset > 6 then
    raise exception 'DATE_NOT_IN_WEEK' using errcode = 'P0001';
  end if;

  v_day := (array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])[v_offset + 1];

  -- Lock any cells already saved for this day so a second fill waits.
  perform 1
  from public.manpower_assignments a
  where a.week_id = p_week_id
    and a.day_key = v_day
  for update;

  for emp in
    select e.id, e.name
    from public.manpower_employees e
    where e.active
    order by e.sort_order, e.name
  loop
    insert into public.manpower_assignments (week_id, employee_id, day_key, cell_value, updated_at)
    values (p_week_id, emp.id, v_day, '', now())
    on conflict (week_id, employee_id, day_key) do nothing;

    select a.cell_value
    into old_val
    from public.manpower_assignments a
    where a.week_id = p_week_id
      and a.employee_id = emp.id
      and a.day_key = v_day
    for update;

    old_val := coalesce(old_val, '');

    update public.manpower_assignments a
    set cell_value = v_status,
        updated_at = now()
    where a.week_id = p_week_id
      and a.employee_id = emp.id
      and a.day_key = v_day
      and btrim(coalesce(a.cell_value, '')) = '';

    wrote := found;

    if wrote then
      insert into public.manpower_crew_audit_log (
        super_id, super_name, week_id, week_label, employee_id, employee_name, day_key, old_value, new_value
      )
      values (
        s.id,
        s.name,
        p_week_id,
        coalesce(v_week.week_label, '?'),
        emp.id,
        coalesce(emp.name, '?'),
        v_day,
        old_val,
        v_status
      );

      begin
        perform manpower_api.maybe_queue_fsi_budget_alert(
          p_week_id, emp.id, v_day, v_status
        );
      exception
        when others then
          null;
      end;

      filled_count := filled_count + 1;
    else
      skipped_count := skipped_count + 1;
    end if;
  end loop;

  return jsonb_build_object(
    'filled', filled_count,
    'skipped', skipped_count,
    'day_key', v_day,
    'status', v_status,
    'date', p_date
  );
end;
$$;

create or replace function public.manpower_fill_holiday_ddo(
  p_token uuid,
  p_week_id uuid,
  p_date date,
  p_status text
)
returns jsonb
language sql
security invoker
set search_path = public, manpower_api
as $$
  select manpower_api.fill_holiday_ddo(p_token, p_week_id, p_date, p_status);
$$;

revoke all on function manpower_api.fill_holiday_ddo(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function manpower_api.fill_holiday_ddo(uuid, uuid, date, text) to anon, authenticated;

revoke all on function public.manpower_fill_holiday_ddo(uuid, uuid, date, text) from public;
grant execute on function public.manpower_fill_holiday_ddo(uuid, uuid, date, text) to anon, authenticated;

notify pgrst, 'reload schema';
