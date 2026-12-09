-- Approved office users can save the shared vendor, architect, and GC directory.
-- This updates only those three org settings.

create or replace function public.save_contact_directory(
  p_material_vendors jsonb,
  p_architects jsonb,
  p_general_contractors jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_approved_user() then
    raise exception 'Not allowed';
  end if;

  if jsonb_typeof(p_material_vendors) is distinct from 'array'
     or jsonb_typeof(p_architects) is distinct from 'array'
     or jsonb_typeof(p_general_contractors) is distinct from 'array' then
    raise exception 'Directory lists must be arrays';
  end if;

  update public.org_settings
  set
    settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object(
      'material_vendors', p_material_vendors,
      'architects', p_architects,
      'general_contractors', p_general_contractors
    ),
    updated_by = auth.uid(),
    updated_at = now()
  where id = 1;

  if not found then
    insert into public.org_settings (id, settings, updated_by, updated_at)
    values (
      1,
      jsonb_build_object(
        'material_vendors', p_material_vendors,
        'architects', p_architects,
        'general_contractors', p_general_contractors
      ),
      auth.uid(),
      now()
    );
  end if;
end;
$$;

revoke all on function public.save_contact_directory(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_contact_directory(jsonb, jsonb, jsonb) to authenticated;
