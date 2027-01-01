-- Holidays and DDO settings for Dispatch.
-- New objects only. Existing tables and functions are left alone.
-- Tables stay closed: RLS on, no policies, no direct grants.
-- Reads and writes go through manpower_api functions that check the PIN session.
-- Federal holiday dates are calculated in the app. This database stores choices,
-- custom holidays, and DDO dates.
-- If a saved DDO date and a Crew off holiday ever share a day, readers treat
-- that day as Holiday.

create table if not exists public.manpower_holiday_modes (
  holiday_key text primary key,
  mode text not null check (mode in ('crew_off', 'note_only', 'hide')),
  updated_at timestamptz not null default now(),
  constraint manpower_holiday_modes_key_check check (
    holiday_key in (
      'new_years',
      'mlk',
      'washingtons_birthday',
      'memorial',
      'juneteenth',
      'independence',
      'labor',
      'columbus',
      'veterans',
      'thanksgiving',
      'day_after_thanksgiving',
      'christmas'
    )
  )
);

comment on table public.manpower_holiday_modes is
  'Per-holiday Dispatch choice. Missing row means Note only, except day_after_thanksgiving which defaults to Hide.';

create table if not exists public.manpower_holiday_day_off_overrides (
  holiday_key text not null,
  holiday_year integer not null,
  day_off date not null,
  updated_at timestamptz not null default now(),
  primary key (holiday_key, holiday_year),
  constraint manpower_holiday_day_off_overrides_key_check check (
    holiday_key in (
      'new_years',
      'mlk',
      'washingtons_birthday',
      'memorial',
      'juneteenth',
      'independence',
      'labor',
      'columbus',
      'veterans',
      'thanksgiving',
      'day_after_thanksgiving',
      'christmas'
    )
  ),
  constraint manpower_holiday_day_off_overrides_year_check check (holiday_year between 1900 and 2200)
);

comment on table public.manpower_holiday_day_off_overrides is
  'One-year day-off change. holiday_year is the year the holiday belongs to, even when the day off falls in the previous December.';

create table if not exists public.manpower_custom_holidays (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  holiday_date date not null,
  mode text not null check (mode in ('crew_off', 'note_only')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manpower_custom_holidays_name_len check (char_length(btrim(name)) between 1 and 80)
);

create unique index if not exists manpower_custom_holidays_date_uidx
  on public.manpower_custom_holidays (holiday_date);

create table if not exists public.manpower_ddo_dates (
  ddo_date date primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.manpower_holiday_audit_log (
  id uuid primary key default gen_random_uuid(),
  super_id uuid references public.manpower_supers(id) on delete set null,
  super_name text not null,
  action text not null,
  detail text not null default '',
  old_value text not null default '',
  new_value text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists manpower_holiday_audit_log_created_at_idx
  on public.manpower_holiday_audit_log (created_at desc);

alter table public.manpower_holiday_modes enable row level security;
alter table public.manpower_holiday_day_off_overrides enable row level security;
alter table public.manpower_custom_holidays enable row level security;
alter table public.manpower_ddo_dates enable row level security;
alter table public.manpower_holiday_audit_log enable row level security;

revoke all on table public.manpower_holiday_modes from public, anon, authenticated;
revoke all on table public.manpower_holiday_day_off_overrides from public, anon, authenticated;
revoke all on table public.manpower_custom_holidays from public, anon, authenticated;
revoke all on table public.manpower_ddo_dates from public, anon, authenticated;
revoke all on table public.manpower_holiday_audit_log from public, anon, authenticated;

create or replace function manpower_api.builtin_holiday_key_ok(p_key text)
returns boolean
language sql
immutable
set search_path = public, manpower_api
as $$
  select coalesce(
    p_key in (
      'new_years',
      'mlk',
      'washingtons_birthday',
      'memorial',
      'juneteenth',
      'independence',
      'labor',
      'columbus',
      'veterans',
      'thanksgiving',
      'day_after_thanksgiving',
      'christmas'
    ),
    false
  );
$$;

create or replace function manpower_api.builtin_holiday_default_mode(p_key text)
returns text
language sql
immutable
set search_path = public, manpower_api
as $$
  select case
    when p_key = 'day_after_thanksgiving' then 'hide'
    else 'note_only'
  end;
$$;

create or replace function manpower_api.log_holiday_change(
  p_super_id uuid,
  p_super_name text,
  p_action text,
  p_detail text,
  p_old_value text,
  p_new_value text
)
returns void
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  insert into public.manpower_holiday_audit_log (
    super_id, super_name, action, detail, old_value, new_value
  )
  values (
    p_super_id,
    coalesce(p_super_name, '?'),
    p_action,
    coalesce(p_detail, ''),
    coalesce(p_old_value, ''),
    coalesce(p_new_value, '')
  );
end;
$$;

create or replace function manpower_api.list_holiday_settings(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_viewer(p_token);
  return jsonb_build_object(
    'modes', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'holiday_key', keys.holiday_key,
            'mode', coalesce(saved.mode, manpower_api.builtin_holiday_default_mode(keys.holiday_key)),
            'is_default', saved.holiday_key is null
          )
          order by keys.sort_order
        ),
        '[]'::jsonb
      )
      from (
        values
          ('new_years', 1),
          ('mlk', 2),
          ('washingtons_birthday', 3),
          ('memorial', 4),
          ('juneteenth', 5),
          ('independence', 6),
          ('labor', 7),
          ('columbus', 8),
          ('veterans', 9),
          ('thanksgiving', 10),
          ('day_after_thanksgiving', 11),
          ('christmas', 12)
      ) as keys(holiday_key, sort_order)
      left join public.manpower_holiday_modes saved on saved.holiday_key = keys.holiday_key
    ),
    'day_off_overrides', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'holiday_key', o.holiday_key,
            'holiday_year', o.holiday_year,
            'day_off', o.day_off
          )
          order by o.holiday_year, o.day_off, o.holiday_key
        ),
        '[]'::jsonb
      )
      from public.manpower_holiday_day_off_overrides o
    ),
    'custom_holidays', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', h.id,
            'name', h.name,
            'holiday_date', h.holiday_date,
            'mode', h.mode
          )
          order by h.holiday_date, h.name
        ),
        '[]'::jsonb
      )
      from public.manpower_custom_holidays h
    ),
    'ddo_dates', (
      select coalesce(
        jsonb_agg(d.ddo_date order by d.ddo_date),
        '[]'::jsonb
      )
      from public.manpower_ddo_dates d
    )
  );
end;
$$;

create or replace function manpower_api.admin_set_holiday_mode(
  p_token uuid,
  p_holiday_key text,
  p_mode text
)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_old text;
begin
  v_admin := manpower_api.require_admin(p_token);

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

create or replace function manpower_api.admin_set_holiday_day_off(
  p_token uuid,
  p_holiday_key text,
  p_holiday_year integer,
  p_day_off date
)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_old date;
begin
  v_admin := manpower_api.require_admin(p_token);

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

create or replace function manpower_api.admin_upsert_custom_holiday(
  p_token uuid,
  p_name text,
  p_holiday_date date,
  p_mode text,
  p_id uuid default null
)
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
  v_admin := manpower_api.require_admin(p_token);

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
  v_admin := manpower_api.require_admin(p_token);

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

-- Adds dates. Never deletes existing DDO dates.
-- Skips a date the database already knows as a DDO date or a Crew off custom holiday.
-- Federal Crew off checks happen in the app preview, because those dates are not stored here.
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
  v_admin := manpower_api.require_admin(p_token);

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
  v_admin := manpower_api.require_admin(p_token);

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

create or replace function manpower_api.admin_list_holiday_audit(
  p_token uuid,
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_admin(p_token);
  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'super_name', l.super_name,
          'action', l.action,
          'detail', l.detail,
          'old_value', l.old_value,
          'new_value', l.new_value,
          'created_at', l.created_at
        )
        order by l.created_at desc
      ),
      '[]'::jsonb
    )
    from (
      select *
      from public.manpower_holiday_audit_log
      order by created_at desc
      limit greatest(1, least(coalesce(p_limit, 100), 500))
    ) l
  );
end;
$$;

create or replace function public.manpower_list_holiday_settings(p_token uuid)
returns jsonb
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.list_holiday_settings(p_token); $$;

create or replace function public.manpower_admin_set_holiday_mode(
  p_token uuid,
  p_holiday_key text,
  p_mode text
)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_set_holiday_mode(p_token, p_holiday_key, p_mode); $$;

create or replace function public.manpower_admin_set_holiday_day_off(
  p_token uuid,
  p_holiday_key text,
  p_holiday_year integer,
  p_day_off date
)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$
  select manpower_api.admin_set_holiday_day_off(p_token, p_holiday_key, p_holiday_year, p_day_off);
$$;

create or replace function public.manpower_admin_upsert_custom_holiday(
  p_token uuid,
  p_name text,
  p_holiday_date date,
  p_mode text,
  p_id uuid default null
)
returns uuid
language sql
security invoker
set search_path = public, manpower_api
as $$
  select manpower_api.admin_upsert_custom_holiday(p_token, p_name, p_holiday_date, p_mode, p_id);
$$;

create or replace function public.manpower_admin_delete_custom_holiday(p_token uuid, p_id uuid)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_delete_custom_holiday(p_token, p_id); $$;

create or replace function public.manpower_admin_import_ddo_dates(p_token uuid, p_dates date[])
returns jsonb
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_import_ddo_dates(p_token, p_dates); $$;

create or replace function public.manpower_admin_delete_ddo_date(p_token uuid, p_ddo_date date)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_delete_ddo_date(p_token, p_ddo_date); $$;

create or replace function public.manpower_admin_list_holiday_audit(
  p_token uuid,
  p_limit integer default 100
)
returns jsonb
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_list_holiday_audit(p_token, p_limit); $$;

revoke all on function manpower_api.builtin_holiday_key_ok(text) from public, anon, authenticated;
revoke all on function manpower_api.builtin_holiday_default_mode(text) from public, anon, authenticated;
revoke all on function manpower_api.log_holiday_change(uuid, text, text, text, text, text) from public, anon, authenticated;

revoke all on function manpower_api.list_holiday_settings(uuid) from public;
revoke all on function manpower_api.admin_set_holiday_mode(uuid, text, text) from public;
revoke all on function manpower_api.admin_set_holiday_day_off(uuid, text, integer, date) from public;
revoke all on function manpower_api.admin_upsert_custom_holiday(uuid, text, date, text, uuid) from public;
revoke all on function manpower_api.admin_delete_custom_holiday(uuid, uuid) from public;
revoke all on function manpower_api.admin_import_ddo_dates(uuid, date[]) from public;
revoke all on function manpower_api.admin_delete_ddo_date(uuid, date) from public;
revoke all on function manpower_api.admin_list_holiday_audit(uuid, integer) from public;

grant execute on function manpower_api.list_holiday_settings(uuid) to anon, authenticated;
grant execute on function manpower_api.admin_set_holiday_mode(uuid, text, text) to anon, authenticated;
grant execute on function manpower_api.admin_set_holiday_day_off(uuid, text, integer, date) to anon, authenticated;
grant execute on function manpower_api.admin_upsert_custom_holiday(uuid, text, date, text, uuid) to anon, authenticated;
grant execute on function manpower_api.admin_delete_custom_holiday(uuid, uuid) to anon, authenticated;
grant execute on function manpower_api.admin_import_ddo_dates(uuid, date[]) to anon, authenticated;
grant execute on function manpower_api.admin_delete_ddo_date(uuid, date) to anon, authenticated;
grant execute on function manpower_api.admin_list_holiday_audit(uuid, integer) to anon, authenticated;

grant execute on function public.manpower_list_holiday_settings(uuid) to anon, authenticated;
grant execute on function public.manpower_admin_set_holiday_mode(uuid, text, text) to anon, authenticated;
grant execute on function public.manpower_admin_set_holiday_day_off(uuid, text, integer, date) to anon, authenticated;
grant execute on function public.manpower_admin_upsert_custom_holiday(uuid, text, date, text, uuid) to anon, authenticated;
grant execute on function public.manpower_admin_delete_custom_holiday(uuid, uuid) to anon, authenticated;
grant execute on function public.manpower_admin_import_ddo_dates(uuid, date[]) to anon, authenticated;
grant execute on function public.manpower_admin_delete_ddo_date(uuid, date) to anon, authenticated;
grant execute on function public.manpower_admin_list_holiday_audit(uuid, integer) to anon, authenticated;

notify pgrst, 'reload schema';
