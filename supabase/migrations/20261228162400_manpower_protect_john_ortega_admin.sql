-- Keep John Ortega as an active Dispatch admin.
-- Super PINs cannot remove his admin access, deactivate him, or delete him.

create or replace function manpower_api.is_protected_owner_super(p_super public.manpower_supers)
returns boolean
language sql
immutable
as $$
  select
    p_super.id = '3591df82-2589-497e-a7e1-dfb7f1d264f0'::uuid
    or lower(trim(coalesce(p_super.name, ''))) = 'john ortega';
$$;

revoke all on function manpower_api.is_protected_owner_super(public.manpower_supers) from public, anon, authenticated;

create or replace function manpower_api.admin_upsert_super(
  p_token uuid,
  p_name text,
  p_pin text,
  p_supervisor_label text default null,
  p_is_admin boolean default false,
  p_super_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public, manpower_api, extensions
as $$
declare
  sid uuid;
  v_person_id uuid;
  v_target public.manpower_supers;
begin
  perform manpower_api.require_admin(p_token);

  if p_super_id is null then
    if p_pin is null or length(trim(p_pin)) < 4 then
      raise exception 'PIN_REQUIRED' using errcode = 'P0001';
    end if;

    select o.id into v_person_id
    from public.org_people o
    where lower(trim(o.name)) = lower(trim(p_name))
    limit 1;

    if v_person_id is null then
      if public.org_pin_in_use(p_pin) then
        raise exception 'PIN_IN_USE' using errcode = 'P0001';
      end if;
      insert into public.org_people (name, pin_hash, active)
      values (trim(p_name), extensions.crypt(trim(p_pin), extensions.gen_salt('bf')), true)
      returning id into v_person_id;
    else
      if public.org_pin_in_use(p_pin, v_person_id) then
        raise exception 'PIN_IN_USE' using errcode = 'P0001';
      end if;
      perform public.org_set_pin(v_person_id, p_pin);
      perform public.org_sync_identity(v_person_id, p_name, null, null, true);
    end if;

    insert into public.manpower_supers (person_id, name, pin_hash, supervisor_label, is_admin)
    values (
      v_person_id,
      trim(p_name),
      (select pin_hash from public.org_people where id = v_person_id),
      p_supervisor_label,
      coalesce(p_is_admin, false)
    )
    returning id into sid;
  else
    select * into v_target
    from public.manpower_supers ms
    where ms.id = p_super_id;

    if not found then
      raise exception 'SUPER_NOT_FOUND' using errcode = 'P0001';
    end if;

    if manpower_api.is_protected_owner_super(v_target) and coalesce(p_is_admin, true) is not true then
      raise exception 'PROTECTED_OWNER_ADMIN' using errcode = 'P0001';
    end if;

    v_person_id := v_target.person_id;

    if v_person_id is null then
      insert into public.org_people (name, pin_hash, active)
      values (
        trim(p_name),
        case
          when p_pin is not null and length(trim(p_pin)) >= 4
          then extensions.crypt(trim(p_pin), extensions.gen_salt('bf'))
          else null
        end,
        true
      )
      returning id into v_person_id;
    end if;

    if p_pin is not null and length(trim(p_pin)) >= 4 then
      if public.org_pin_in_use(p_pin, v_person_id) then
        raise exception 'PIN_IN_USE' using errcode = 'P0001';
      end if;
      perform public.org_set_pin(v_person_id, p_pin);
    end if;

    perform public.org_sync_identity(v_person_id, p_name, null, null, null);

    update public.manpower_supers
    set person_id = v_person_id,
        supervisor_label = p_supervisor_label,
        is_admin = case
          when manpower_api.is_protected_owner_super(v_target) then true
          else coalesce(p_is_admin, is_admin)
        end,
        active = case
          when manpower_api.is_protected_owner_super(v_target) then true
          else active
        end,
        updated_at = now()
    where id = p_super_id
    returning id into sid;
  end if;

  return sid;
end;
$$;

create or replace function manpower_api.admin_set_super_active(p_token uuid, p_super_id uuid, p_active boolean)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_target public.manpower_supers;
begin
  perform manpower_api.require_admin(p_token);

  select * into v_target
  from public.manpower_supers
  where id = p_super_id;

  if not found then
    raise exception 'SUPER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if manpower_api.is_protected_owner_super(v_target) and coalesce(p_active, false) is not true then
    raise exception 'PROTECTED_OWNER_ADMIN' using errcode = 'P0001';
  end if;

  update public.manpower_supers
  set active = p_active, updated_at = now()
  where id = p_super_id;

  return true;
end;
$$;

create or replace function manpower_api.admin_delete_super(p_token uuid, p_super_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, manpower_api
as $$
declare
  v_admin public.manpower_supers;
  v_target public.manpower_supers;
  v_admin_count integer;
begin
  v_admin := manpower_api.require_admin(p_token);

  if p_super_id is null then
    raise exception 'SUPER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_admin.id = p_super_id then
    raise exception 'CANNOT_DELETE_SELF' using errcode = 'P0001';
  end if;

  select * into v_target
  from public.manpower_supers
  where id = p_super_id;

  if not found then
    raise exception 'SUPER_NOT_FOUND' using errcode = 'P0001';
  end if;

  if manpower_api.is_protected_owner_super(v_target) then
    raise exception 'PROTECTED_OWNER_ADMIN' using errcode = 'P0001';
  end if;

  if coalesce(v_target.is_preview, false) then
    raise exception 'CANNOT_DELETE_PREVIEW' using errcode = 'P0001';
  end if;

  if v_target.is_admin and v_target.active then
    select count(*) into v_admin_count
    from public.manpower_supers
    where is_admin and active;
    if v_admin_count <= 1 then
      raise exception 'LAST_ADMIN' using errcode = 'P0001';
    end if;
  end if;

  delete from public.manpower_supers
  where id = p_super_id;

  return true;
end;
$$;

notify pgrst, 'reload schema';
