-- Let Robert open Jobs, Setup, and Holidays in Dispatch Settings.
-- Full admin checks stay in place for People, Log, and super PIN changes.
-- Robert is the active super whose supervisor_label is Robert.

create or replace function manpower_api.require_settings_admin(p_token uuid)
returns public.manpower_supers
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  s public.manpower_supers;
begin
  s := manpower_api.require_super(p_token);
  if not s.is_admin and s.supervisor_label is distinct from 'Robert' then
    raise exception 'ADMIN_REQUIRED' using errcode = 'P0001';
  end if;
  return s;
end;
$$;

revoke all on function manpower_api.require_settings_admin(uuid) from public, anon, authenticated;

create or replace function manpower_api.admin_list_projects(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_settings_admin(p_token);
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'job_number', p.job_number, 'job_name', p.job_name, 'label', trim(p.job_number || ' ' || p.job_name), 'is_done', coalesce(s.is_done, false)) order by case when coalesce(s.is_done, false) then 1 else 0 end, p.job_number), '[]'::jsonb) from public.projects p left join public.manpower_project_status s on s.project_id = p.id where trim(coalesce(p.job_number, '') || ' ' || coalesce(p.job_name, '')) <> '');
end;
$$;

create or replace function manpower_api.admin_set_project_done(p_token uuid, p_project_id uuid, p_done boolean)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_settings_admin(p_token);
  if p_done then
    perform public.wipe_field_tools_receipts_for_project(p_project_id);
    insert into public.manpower_project_status (project_id, is_done, marked_done_at, updated_at)
    values (p_project_id, true, now(), now())
    on conflict (project_id) do update
      set is_done = true, marked_done_at = now(), updated_at = now();
    perform public.apply_project_field_app_visibility(p_project_id, true);
  else
    insert into public.manpower_project_status (project_id, is_done, marked_active_at, updated_at)
    values (p_project_id, false, now(), now())
    on conflict (project_id) do update
      set is_done = false, marked_active_at = now(), updated_at = now();
    perform public.apply_project_field_app_visibility(p_project_id, false);
  end if;
  return true;
end;
$$;

create or replace function manpower_api.admin_list_manual_jobs(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_settings_admin(p_token);
  return (select coalesce(jsonb_agg(jsonb_build_object('name', names.name, 'is_hidden', exists (select 1 from public.manpower_hidden_manual_jobs h where h.job_name_lower = lower(names.name))) order by names.name), '[]'::jsonb) from (select distinct j.name from public.manpower_jobs j where j.project_id is null and trim(j.name) <> '') names);
end;
$$;

create or replace function manpower_api.admin_set_manual_job_hidden(p_token uuid, p_job_name text, p_hidden boolean)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare key text := lower(trim(p_job_name));
begin
  perform manpower_api.require_settings_admin(p_token);
  if key = '' then raise exception 'JOB_NAME_REQUIRED' using errcode = 'P0001'; end if;
  if p_hidden then
    insert into public.manpower_hidden_manual_jobs (job_name_lower, hidden_at) values (key, now()) on conflict (job_name_lower) do update set hidden_at = now();
    delete from public.manpower_jobs j where j.project_id is null and lower(trim(j.name)) = key;
  else
    delete from public.manpower_hidden_manual_jobs where job_name_lower = key;
  end if;
  return true;
end;
$$;

create or replace function manpower_api.admin_list_role_settings(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_settings_admin(p_token);
  return (select coalesce(jsonb_agg(jsonb_build_object('role', rs.role, 'visible_in_add', rs.visible_in_add, 'sort_order', rs.sort_order, 'crew_count', (select count(*)::int from public.manpower_employees e where e.active and (e.role = rs.role or (rs.role = 'journeyman' and e.role = 'normal')))) order by rs.sort_order, rs.role), '[]'::jsonb) from public.manpower_role_settings rs);
end;
$$;

create or replace function manpower_api.admin_set_role_visible(p_token uuid, p_role text, p_visible boolean)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare visible_count int;
begin
  perform manpower_api.require_settings_admin(p_token);

  if p_role not in ('foreman', 'crew_foreman', 'leadman', 'apprentice', 'wallcovering', 'journeyman') then
    raise exception 'INVALID_ROLE' using errcode = 'P0001';
  end if;

  if not p_visible then
    select count(*) into visible_count
    from public.manpower_role_settings
    where visible_in_add and role <> p_role;

    if visible_count = 0 then
      raise exception 'LAST_VISIBLE_ROLE' using errcode = 'P0001';
    end if;
  end if;

  update public.manpower_role_settings
  set visible_in_add = p_visible, updated_at = now()
  where role = p_role;

  return true;
end;
$$;

create or replace function manpower_api.admin_list_assignment_statuses(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_settings_admin(p_token);
  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'name', s.name,
          'sort_order', s.sort_order,
          'is_builtin', s.is_builtin,
          'active', s.active
        )
        order by s.sort_order, s.name
      ),
      '[]'::jsonb
    )
    from public.manpower_assignment_statuses s
  );
end;
$$;

create or replace function manpower_api.admin_upsert_assignment_status(p_token uuid, p_name text, p_status_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  clean_name text := trim(coalesce(p_name, ''));
  sid uuid;
  next_order int;
begin
  perform manpower_api.require_settings_admin(p_token);

  if clean_name = '' then
    raise exception 'INVALID_STATUS_NAME' using errcode = 'P0001';
  end if;

  if lower(clean_name) = 'none' then
    raise exception 'RESERVED_STATUS_NAME' using errcode = 'P0001';
  end if;

  if p_status_id is not null then
    update public.manpower_assignment_statuses
    set name = clean_name, updated_at = now()
    where id = p_status_id and not is_builtin
    returning id into sid;

    if sid is null then
      raise exception 'CANNOT_EDIT_BUILTIN_STATUS' using errcode = 'P0001';
    end if;

    return sid;
  end if;

  if exists (
    select 1
    from public.manpower_assignment_statuses s
    where lower(trim(s.name)) = lower(clean_name)
  ) then
    raise exception 'DUPLICATE_STATUS_NAME' using errcode = 'P0001';
  end if;

  select coalesce(max(sort_order), 0) + 1
  into next_order
  from public.manpower_assignment_statuses;

  insert into public.manpower_assignment_statuses (name, sort_order, is_builtin, active)
  values (clean_name, next_order, false, true)
  returning id into sid;

  return sid;
end;
$$;

create or replace function manpower_api.admin_set_assignment_status_active(p_token uuid, p_status_id uuid, p_active boolean)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_settings_admin(p_token);

  if not p_active then
    update public.manpower_assignment_statuses
    set active = false, updated_at = now()
    where id = p_status_id and not is_builtin;

    if not found then
      raise exception 'CANNOT_REMOVE_BUILTIN_STATUS' using errcode = 'P0001';
    end if;

    return true;
  end if;

  update public.manpower_assignment_statuses
  set active = true, updated_at = now()
  where id = p_status_id;

  if not found then
    raise exception 'STATUS_NOT_FOUND' using errcode = 'P0001';
  end if;

  return true;
end;
$$;

create or replace function manpower_api.admin_set_holiday_mode(p_token uuid, p_holiday_key text, p_mode text)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_old text;
begin
  v_admin := manpower_api.require_settings_admin(p_token);

  if not manpower_api.builtin_holiday_key_ok(p_holiday_key) then
    raise exception 'UNKNOWN_HOLIDAY_KEY' using errcode = 'P0001';
  end if;

  if p_mode is null or p_mode not in ('crew_off', 'note_only', 'hide') then
    raise exception 'INVALID_HOLIDAY_MODE' using errcode = 'P0001';
  end if;

  select m.mode into v_old
  from public.manpower_holiday_modes m
  where m.holiday_key = p_holiday_key;

  v_old := coalesce(v_old, manpower_api.builtin_holiday_default_mode(p_holiday_key));

  insert into public.manpower_holiday_modes (holiday_key, mode, updated_at)
  values (p_holiday_key, p_mode, now())
  on conflict (holiday_key) do update
    set mode = excluded.mode, updated_at = now();

  if v_old is distinct from p_mode then
    perform manpower_api.log_holiday_change(
      v_admin.id,
      v_admin.name,
      'holiday_mode',
      p_holiday_key,
      v_old,
      p_mode
    );
  end if;

  return true;
end;
$$;

create or replace function manpower_api.admin_set_holiday_day_off(p_token uuid, p_holiday_key text, p_holiday_year integer, p_day_off date)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_old date;
begin
  v_admin := manpower_api.require_settings_admin(p_token);

  if not manpower_api.builtin_holiday_key_ok(p_holiday_key) then
    raise exception 'UNKNOWN_HOLIDAY_KEY' using errcode = 'P0001';
  end if;

  if p_holiday_year is null or p_holiday_year < 1900 or p_holiday_year > 2200 then
    raise exception 'INVALID_HOLIDAY_YEAR' using errcode = 'P0001';
  end if;

  select o.day_off into v_old
  from public.manpower_holiday_day_off_overrides o
  where o.holiday_key = p_holiday_key
    and o.holiday_year = p_holiday_year;

  if p_day_off is null then
    delete from public.manpower_holiday_day_off_overrides
    where holiday_key = p_holiday_key
      and holiday_year = p_holiday_year;

    if v_old is not null then
      perform manpower_api.log_holiday_change(
        v_admin.id,
        v_admin.name,
        'holiday_day_off',
        p_holiday_key || ' ' || p_holiday_year::text,
        v_old::text,
        ''
      );
    end if;

    return true;
  end if;

  insert into public.manpower_holiday_day_off_overrides (holiday_key, holiday_year, day_off, updated_at)
  values (p_holiday_key, p_holiday_year, p_day_off, now())
  on conflict (holiday_key, holiday_year) do update
    set day_off = excluded.day_off, updated_at = now();

  if v_old is distinct from p_day_off then
    perform manpower_api.log_holiday_change(
      v_admin.id,
      v_admin.name,
      'holiday_day_off',
      p_holiday_key || ' ' || p_holiday_year::text,
      coalesce(v_old::text, ''),
      p_day_off::text
    );
  end if;

  return true;
end;
$$;

create or replace function manpower_api.admin_upsert_custom_holiday(p_token uuid, p_name text, p_holiday_date date, p_mode text, p_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
  v_old public.manpower_custom_holidays;
begin
  v_admin := manpower_api.require_settings_admin(p_token);

  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'INVALID_HOLIDAY_NAME' using errcode = 'P0001';
  end if;

  if p_holiday_date is null then
    raise exception 'INVALID_HOLIDAY_DATE' using errcode = 'P0001';
  end if;

  if p_mode is null or p_mode not in ('crew_off', 'note_only') then
    raise exception 'INVALID_HOLIDAY_MODE' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.manpower_custom_holidays h
    where h.holiday_date = p_holiday_date
      and h.id is distinct from p_id
  ) then
    raise exception 'DUPLICATE_CUSTOM_HOLIDAY' using errcode = 'P0001';
  end if;

  if p_id is null then
    insert into public.manpower_custom_holidays (name, holiday_date, mode)
    values (v_name, p_holiday_date, p_mode)
    returning id into v_id;

    perform manpower_api.log_holiday_change(
      v_admin.id,
      v_admin.name,
      'custom_holiday_add',
      v_name,
      '',
      p_holiday_date::text || ' ' || p_mode
    );

    return v_id;
  end if;

  select * into v_old
  from public.manpower_custom_holidays
  where id = p_id;

  if not found then
    raise exception 'CUSTOM_HOLIDAY_NOT_FOUND' using errcode = 'P0001';
  end if;

  update public.manpower_custom_holidays
  set name = v_name, holiday_date = p_holiday_date, mode = p_mode, updated_at = now()
  where id = p_id
  returning id into v_id;

  if v_old.name is distinct from v_name
    or v_old.holiday_date is distinct from p_holiday_date
    or v_old.mode is distinct from p_mode
  then
    perform manpower_api.log_holiday_change(
      v_admin.id,
      v_admin.name,
      'custom_holiday_edit',
      v_name,
      v_old.holiday_date::text || ' ' || v_old.mode || ' ' || v_old.name,
      p_holiday_date::text || ' ' || p_mode || ' ' || v_name
    );
  end if;

  return v_id;
end;
$$;

create or replace function manpower_api.admin_delete_custom_holiday(p_token uuid, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_old public.manpower_custom_holidays;
begin
  v_admin := manpower_api.require_settings_admin(p_token);

  select * into v_old
  from public.manpower_custom_holidays
  where id = p_id;

  if not found then
    raise exception 'CUSTOM_HOLIDAY_NOT_FOUND' using errcode = 'P0001';
  end if;

  delete from public.manpower_custom_holidays where id = p_id;

  perform manpower_api.log_holiday_change(
    v_admin.id,
    v_admin.name,
    'custom_holiday_delete',
    v_old.name,
    v_old.holiday_date::text || ' ' || v_old.mode,
    ''
  );

  return true;
end;
$$;

create or replace function manpower_api.admin_import_ddo_dates(p_token uuid, p_dates date[])
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_added date[];
  v_skipped date[];
begin
  v_admin := manpower_api.require_settings_admin(p_token);

  if p_dates is null then
    raise exception 'DDO_DATES_REQUIRED' using errcode = 'P0001';
  end if;

  if cardinality(p_dates) > 100 then
    raise exception 'DDO_IMPORT_TOO_LARGE' using errcode = 'P0001';
  end if;

  if exists (select 1 from unnest(p_dates) as raw(ddo_date) where raw.ddo_date is null) then
    raise exception 'INVALID_DDO_DATE' using errcode = 'P0001';
  end if;

  with incoming as (
    select distinct raw.ddo_date
    from unnest(p_dates) as raw(ddo_date)
  ),
  classified as (
    select
      incoming.ddo_date,
      exists (
        select 1 from public.manpower_ddo_dates existing
        where existing.ddo_date = incoming.ddo_date
      )
      or exists (
        select 1 from public.manpower_custom_holidays holiday
        where holiday.holiday_date = incoming.ddo_date
          and holiday.mode = 'crew_off'
      ) as skipped
    from incoming
  ),
  inserted as (
    insert into public.manpower_ddo_dates (ddo_date)
    select classified.ddo_date
    from classified
    where not classified.skipped
    order by classified.ddo_date
    on conflict (ddo_date) do nothing
    returning ddo_date
  )
  select
    coalesce((select array_agg(inserted.ddo_date order by inserted.ddo_date) from inserted), '{}'::date[]),
    coalesce((
      select array_agg(classified.ddo_date order by classified.ddo_date)
      from classified
      where classified.skipped
    ), '{}'::date[])
  into v_added, v_skipped;

  if cardinality(v_added) > 0 then
    perform manpower_api.log_holiday_change(
      v_admin.id,
      v_admin.name,
      'ddo_import',
      cardinality(v_added)::text || ' added',
      '',
      array_to_string(v_added, ', ')
    );
  end if;

  return jsonb_build_object(
    'added', to_jsonb(v_added),
    'skipped', to_jsonb(v_skipped)
  );
end;
$$;

create or replace function manpower_api.admin_delete_ddo_date(p_token uuid, p_ddo_date date)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
begin
  v_admin := manpower_api.require_settings_admin(p_token);

  if p_ddo_date is null then
    raise exception 'INVALID_DDO_DATE' using errcode = 'P0001';
  end if;

  delete from public.manpower_ddo_dates where ddo_date = p_ddo_date;

  if not found then
    raise exception 'DDO_DATE_NOT_FOUND' using errcode = 'P0001';
  end if;

  perform manpower_api.log_holiday_change(
    v_admin.id,
    v_admin.name,
    'ddo_delete',
    p_ddo_date::text,
    p_ddo_date::text,
    ''
  );

  return true;
end;
$$;
