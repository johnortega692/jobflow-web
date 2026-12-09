-- Approved office users can save which paint products are hidden from submittals.
-- This updates only that one org setting. It does not open the rest of org_settings.

create or replace function public.save_paint_submittal_hidden_products(p_names text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cleaned text[] := array[]::text[];
  item text;
  seen text[] := array[]::text[];
begin
  if auth.uid() is null or not public.is_approved_user() then
    raise exception 'Not allowed';
  end if;

  foreach item in array coalesce(p_names, array[]::text[])
  loop
    item := btrim(item);
    if item = '' or lower(item) = any (seen) then
      continue;
    end if;
    seen := array_append(seen, lower(item));
    cleaned := array_append(cleaned, item);
  end loop;

  update public.org_settings
  set
    settings = jsonb_set(
      coalesce(settings, '{}'::jsonb),
      '{paint_submittal_hidden_products}',
      to_jsonb(cleaned),
      true
    ),
    updated_by = auth.uid(),
    updated_at = now()
  where id = 1;

  if not found then
    insert into public.org_settings (id, settings, updated_by, updated_at)
    values (
      1,
      jsonb_build_object('paint_submittal_hidden_products', to_jsonb(cleaned)),
      auth.uid(),
      now()
    );
  end if;
end;
$$;

revoke all on function public.save_paint_submittal_hidden_products(text[]) from public, anon;
grant execute on function public.save_paint_submittal_hidden_products(text[]) to authenticated;
