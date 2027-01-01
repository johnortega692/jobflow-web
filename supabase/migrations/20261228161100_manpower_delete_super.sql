-- Let a Dispatch admin delete a super login.
-- Keep crew log rows by clearing the deleted super id and leaving super_name.

alter table public.manpower_crew_audit_log
  alter column super_id drop not null;

alter table public.manpower_crew_audit_log
  drop constraint if exists manpower_crew_audit_log_super_id_fkey;

alter table public.manpower_crew_audit_log
  add constraint manpower_crew_audit_log_super_id_fkey
  foreign key (super_id) references public.manpower_supers(id) on delete set null;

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

create or replace function public.manpower_admin_delete_super(p_token uuid, p_super_id uuid)
returns boolean
language sql
security invoker
set search_path = public, manpower_api
as $$ select manpower_api.admin_delete_super(p_token, p_super_id); $$;

revoke all on function manpower_api.admin_delete_super(uuid, uuid) from public;
grant execute on function manpower_api.admin_delete_super(uuid, uuid) to anon, authenticated;
grant execute on function public.manpower_admin_delete_super(uuid, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
