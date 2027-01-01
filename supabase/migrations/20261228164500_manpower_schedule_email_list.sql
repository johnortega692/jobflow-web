-- Shared Dispatch schedule email list.
-- New objects only. Does not change existing tables or functions.
-- Run in the Supabase SQL editor. Do not apply from the agent.

create table if not exists public.manpower_schedule_email_list (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint manpower_schedule_email_list_name_len
    check (char_length(btrim(name)) between 1 and 80),
  constraint manpower_schedule_email_list_email_len
    check (char_length(email) between 3 and 254),
  constraint manpower_schedule_email_list_email_format
    check (email = lower(btrim(email)) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$')
);

comment on table public.manpower_schedule_email_list is
  'Shared name and email list for Dispatch Email week. Read and write only through manpower RPCs.';

create unique index if not exists manpower_schedule_email_list_email_uidx
  on public.manpower_schedule_email_list (lower(email));

alter table public.manpower_schedule_email_list enable row level security;

revoke all on table public.manpower_schedule_email_list from public, anon, authenticated;

create or replace function manpower_api.normalize_schedule_email_name(p_name text)
returns text
language plpgsql
immutable
set search_path = public, manpower_api
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
begin
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'INVALID_EMAIL_NAME' using errcode = 'P0001';
  end if;
  return v_name;
end;
$$;

create or replace function manpower_api.normalize_schedule_email(p_email text)
returns text
language plpgsql
immutable
set search_path = public, manpower_api
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(v_email) < 3
     or char_length(v_email) > 254
     or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'INVALID_EMAIL' using errcode = 'P0001';
  end if;
  return v_email;
end;
$$;

create or replace function manpower_api.list_schedule_email_list(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  -- Signed-in supers can read. Preview sessions are rejected.
  perform manpower_api.require_super(p_token);

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'name', e.name,
          'email', e.email
        )
        order by e.name, e.email
      ),
      '[]'::jsonb
    )
    from public.manpower_schedule_email_list e
  );
end;
$$;

create or replace function manpower_api.admin_add_schedule_email(
  p_token uuid,
  p_name text,
  p_email text
)
returns uuid
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_name text;
  v_email text;
  v_id uuid;
  v_count integer;
begin
  v_admin := manpower_api.require_admin(p_token);
  v_name := manpower_api.normalize_schedule_email_name(p_name);
  v_email := manpower_api.normalize_schedule_email(p_email);

  lock table public.manpower_schedule_email_list in share row exclusive mode;

  select count(*) into v_count from public.manpower_schedule_email_list;
  if v_count >= 50 then
    raise exception 'EMAIL_LIST_FULL' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.manpower_schedule_email_list e
    where lower(e.email) = v_email
  ) then
    raise exception 'DUPLICATE_EMAIL' using errcode = 'P0001';
  end if;

  insert into public.manpower_schedule_email_list (name, email)
  values (v_name, v_email)
  returning id into v_id;

  perform manpower_api.log_holiday_change(
    v_admin.id,
    v_admin.name,
    'schedule_email_add',
    v_name,
    '',
    v_name || ' <' || v_email || '>'
  );

  return v_id;
end;
$$;

create or replace function manpower_api.admin_edit_schedule_email(
  p_token uuid,
  p_id uuid,
  p_name text,
  p_email text
)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_name text;
  v_email text;
  v_old public.manpower_schedule_email_list;
begin
  v_admin := manpower_api.require_admin(p_token);
  v_name := manpower_api.normalize_schedule_email_name(p_name);
  v_email := manpower_api.normalize_schedule_email(p_email);

  select * into v_old
  from public.manpower_schedule_email_list
  where id = p_id
  for update;

  if not found then
    raise exception 'EMAIL_NOT_FOUND' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.manpower_schedule_email_list e
    where lower(e.email) = v_email
      and e.id is distinct from p_id
  ) then
    raise exception 'DUPLICATE_EMAIL' using errcode = 'P0001';
  end if;

  update public.manpower_schedule_email_list
  set name = v_name,
      email = v_email,
      updated_at = now()
  where id = p_id;

  perform manpower_api.log_holiday_change(
    v_admin.id,
    v_admin.name,
    'schedule_email_edit',
    v_name,
    v_old.name || ' <' || v_old.email || '>',
    v_name || ' <' || v_email || '>'
  );

  return true;
end;
$$;

create or replace function manpower_api.admin_remove_schedule_email(
  p_token uuid,
  p_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_old public.manpower_schedule_email_list;
begin
  v_admin := manpower_api.require_admin(p_token);

  select * into v_old
  from public.manpower_schedule_email_list
  where id = p_id
  for update;

  if not found then
    raise exception 'EMAIL_NOT_FOUND' using errcode = 'P0001';
  end if;

  delete from public.manpower_schedule_email_list
  where id = p_id;

  perform manpower_api.log_holiday_change(
    v_admin.id,
    v_admin.name,
    'schedule_email_remove',
    v_old.name,
    v_old.name || ' <' || v_old.email || '>',
    ''
  );

  return true;
end;
$$;

create or replace function public.manpower_list_schedule_email_list(p_token uuid)
returns jsonb
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.list_schedule_email_list(p_token); $$;

create or replace function public.manpower_admin_add_schedule_email(
  p_token uuid,
  p_name text,
  p_email text
)
returns uuid
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_add_schedule_email(p_token, p_name, p_email); $$;

create or replace function public.manpower_admin_edit_schedule_email(
  p_token uuid,
  p_id uuid,
  p_name text,
  p_email text
)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_edit_schedule_email(p_token, p_id, p_name, p_email); $$;

create or replace function public.manpower_admin_remove_schedule_email(
  p_token uuid,
  p_id uuid
)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_remove_schedule_email(p_token, p_id); $$;

revoke all on function manpower_api.normalize_schedule_email_name(text) from public, anon, authenticated;
revoke all on function manpower_api.normalize_schedule_email(text) from public, anon, authenticated;

revoke all on function manpower_api.list_schedule_email_list(uuid) from public;
revoke all on function manpower_api.admin_add_schedule_email(uuid, text, text) from public;
revoke all on function manpower_api.admin_edit_schedule_email(uuid, uuid, text, text) from public;
revoke all on function manpower_api.admin_remove_schedule_email(uuid, uuid) from public;

grant execute on function manpower_api.list_schedule_email_list(uuid) to anon, authenticated;
grant execute on function manpower_api.admin_add_schedule_email(uuid, text, text) to anon, authenticated;
grant execute on function manpower_api.admin_edit_schedule_email(uuid, uuid, text, text) to anon, authenticated;
grant execute on function manpower_api.admin_remove_schedule_email(uuid, uuid) to anon, authenticated;

grant execute on function public.manpower_list_schedule_email_list(uuid) to anon, authenticated;
grant execute on function public.manpower_admin_add_schedule_email(uuid, text, text) to anon, authenticated;
grant execute on function public.manpower_admin_edit_schedule_email(uuid, uuid, text, text) to anon, authenticated;
grant execute on function public.manpower_admin_remove_schedule_email(uuid, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
