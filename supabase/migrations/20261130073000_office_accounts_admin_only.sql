-- Office access flags are set by an admin (or the server), never by the signed-in user.

revoke update (approved_at, app_role, settings_tabs, organization_id)
  on table public.profiles
  from public, anon, authenticated;

revoke insert (approved_at, app_role, settings_tabs, organization_id)
  on table public.profiles
  from public, anon, authenticated;

create or replace function public.profiles_block_self_promotion()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.approved_at is not distinct from old.approved_at
     and new.app_role is not distinct from old.app_role
     and new.settings_tabs is not distinct from old.settings_tabs
     and new.organization_id is not distinct from old.organization_id
  then
    return new;
  end if;

  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' then
    return new;
  end if;

  if auth.uid() is not null and public.is_app_admin(auth.uid()) then
    return new;
  end if;

  raise exception 'Only an admin can change office access';
end;
$$;

drop trigger if exists profiles_block_self_promotion on public.profiles;
create trigger profiles_block_self_promotion
  before update on public.profiles
  for each row
  execute function public.profiles_block_self_promotion();

revoke all on function public.profiles_block_self_promotion() from public, anon, authenticated;
