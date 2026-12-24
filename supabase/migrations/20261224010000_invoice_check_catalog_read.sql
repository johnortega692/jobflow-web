-- Invoice Check compares vendor invoices with the catalog.
-- Approved office users can read prices, sundry categories, and sales tax.
-- Changing prices, items, or tax stays admin-only.

create or replace function public.jobflow_admin_list_material_prices()
returns jsonb
language plpgsql
stable
security definer
set search_path to public
as $$
declare
  v_items jsonb;
begin
  if auth.uid() is null or not public.is_approved_user() then
    return jsonb_build_object('ok', false, 'error', 'Sign in required');
  end if;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.section, x.category, x.name), '[]'::jsonb)
  into v_items
  from (
    select
      c.id,
      c.section,
      c.category,
      c.name,
      coalesce(c.nickname, '') as nickname,
      coalesce(c.product_id, '') as product_id,
      c.unit_cost,
      coalesce(c.sheen_costs, '{}'::jsonb) as sheen_costs,
      coalesce(c.akas, '{}'::text[]) as akas,
      case
        when c.section = 'paint_product' and coalesce(cardinality(c.sheens), 0) = 0 then (
          select coalesce(jsonb_agg(s.name order by s.sort_order, s.name), '[]'::jsonb)
          from public.field_tools_catalog_items s
          where s.section = 'sheen' and s.active and btrim(s.name) <> ''
        )
        else coalesce(to_jsonb(c.sheens), '[]'::jsonb)
      end as sheens,
      (
        select coalesce(jsonb_agg(v.name order by v.name), '[]'::jsonb)
        from public.field_tools_catalog_item_vendors civ
        join public.field_tools_vendors v on v.id = civ.vendor_id
        where civ.catalog_item_id = c.id
      ) as vendor_names
    from public.field_tools_catalog_items c
    where c.active
      and c.section in ('sundry', 'paint_product')
  ) x;

  return jsonb_build_object('ok', true, 'items', v_items);
end;
$$;

create or replace function public.jobflow_admin_list_sundry_categories()
returns jsonb
language plpgsql
stable
security definer
set search_path to public
as $$
begin
  if auth.uid() is null or not public.is_approved_user() then
    return jsonb_build_object('ok', false, 'error', 'Sign in required');
  end if;

  return jsonb_build_object(
    'ok', true,
    'categories', coalesce((
      select jsonb_agg(name order by name)
      from (
        select btrim(c.name) as name
        from public.field_tools_sundry_categories c
        where btrim(c.name) <> ''
        union
        select btrim(i.category) as name
        from public.field_tools_catalog_items i
        where i.active
          and i.section = 'sundry'
          and btrim(i.category) <> ''
      ) names
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.jobflow_admin_material_tax(p_tax_percent numeric default null)
returns jsonb
language plpgsql
security definer
set search_path to public
as $$
declare
  v_tax numeric;
begin
  if auth.uid() is null or not public.is_approved_user() then
    return jsonb_build_object('ok', false, 'error', 'Sign in required');
  end if;

  if p_tax_percent is not null then
    if not exists (
      select 1 from public.profiles pr
      where pr.id = auth.uid() and pr.app_role = 'admin'
    ) then
      return jsonb_build_object('ok', false, 'error', 'Admin access required');
    end if;
    if p_tax_percent < 0 or p_tax_percent > 25 then
      return jsonb_build_object('ok', false, 'error', 'Sales tax must be between 0 and 25 percent.');
    end if;
    v_tax := round(p_tax_percent, 2);
    update public.field_tools_material_report_settings
    set tax_percent = v_tax, updated_at = now()
    where id = 1;
    if not found then
      insert into public.field_tools_material_report_settings (id, tax_percent)
      values (1, v_tax);
    end if;
  end if;

  select coalesce(s.tax_percent, 10.25) into v_tax
  from public.field_tools_material_report_settings s
  where s.id = 1;
  return jsonb_build_object('ok', true, 'tax_percent', coalesce(v_tax, 10.25));
end;
$$;

revoke all on function public.jobflow_admin_list_material_prices() from public, anon;
grant execute on function public.jobflow_admin_list_material_prices() to authenticated;

revoke all on function public.jobflow_admin_list_sundry_categories() from public, anon;
grant execute on function public.jobflow_admin_list_sundry_categories() to authenticated;

revoke all on function public.jobflow_admin_material_tax(numeric) from public, anon;
grant execute on function public.jobflow_admin_material_tax(numeric) to authenticated;

notify pgrst, 'reload schema';
