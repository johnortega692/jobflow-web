-- Approved office users can set VOC (g/L) on a Field Tools paint product.
-- This updates only that column. It does not open the rest of the catalog.

create or replace function public.save_paint_product_voc(p_id uuid, p_voc text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_approved_user() then
    raise exception 'Not allowed';
  end if;

  update public.field_tools_catalog_items
  set voc = nullif(btrim(coalesce(p_voc, '')), '')
  where id = p_id
    and section = 'paint_product'
    and active;

  if not found then
    raise exception 'Paint product not found';
  end if;
end;
$$;

revoke all on function public.save_paint_product_voc(uuid, text) from public, anon;
grant execute on function public.save_paint_product_voc(uuid, text) to authenticated;
