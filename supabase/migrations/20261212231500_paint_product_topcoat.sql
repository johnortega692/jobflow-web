-- Optional top coat on a paint product. The color keeps its own sheets.
-- The sheen chosen on the color row is the top coat's sheen. TBD means the architect has not picked.

ALTER TABLE public.field_tools_catalog_items
  ADD COLUMN IF NOT EXISTS paired_topcoat_id uuid;

CREATE INDEX IF NOT EXISTS field_tools_catalog_items_paired_topcoat_id_idx
  ON public.field_tools_catalog_items (paired_topcoat_id);

COMMENT ON COLUMN public.field_tools_catalog_items.paired_topcoat_id IS
  'Clear or other finish applied over this color product. Null when the product has no top coat.';

UPDATE public.field_tools_catalog_items AS color
SET paired_topcoat_id = clear.id
FROM public.field_tools_catalog_items AS clear
WHERE color.section = 'paint_product'
  AND color.name = 'Solid Metal'
  AND color.category = 'WolfGordon'
  AND clear.section = 'paint_product'
  AND clear.name = 'Ultra Clear'
  AND clear.category = 'WolfGordon'
  AND clear.active
  AND color.paired_topcoat_id IS NULL;

CREATE OR REPLACE FUNCTION public.save_paint_product_topcoat(p_id uuid, p_topcoat_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  IF p_topcoat_id IS NOT NULL AND p_topcoat_id = p_id THEN
    RAISE EXCEPTION 'A product cannot be its own top coat';
  END IF;

  IF p_topcoat_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.field_tools_catalog_items
    WHERE id = p_topcoat_id
      AND section = 'paint_product'
      AND active
  ) THEN
    RAISE EXCEPTION 'Top coat not found';
  END IF;

  UPDATE public.field_tools_catalog_items
  SET paired_topcoat_id = p_topcoat_id
  WHERE id = p_id
    AND section = 'paint_product'
    AND active;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paint product not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_paint_product_topcoat(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_paint_product_topcoat(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_field_tools_paint_catalog_for_jobflow()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'products', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id,
        'product', c.name,
        'category', c.category,
        'vendor_names', (
          SELECT coalesce(jsonb_agg(v.name ORDER BY v.sort_order, v.name), '[]'::jsonb)
          FROM public.field_tools_catalog_item_vendors civ
          JOIN public.field_tools_vendors v ON v.id = civ.vendor_id
          WHERE civ.catalog_item_id = c.id
        ),
        'sheens', to_jsonb(coalesce(c.sheens, '{}'::text[])),
        'sort_order', c.sort_order,
        'is_primer', coalesce(c.is_primer, false),
        'paired_primer_id', c.paired_primer_id,
        'paired_topcoat_id', c.paired_topcoat_id,
        'voc', nullif(btrim(c.voc), ''),
        'voc_by_sheen', coalesce(c.voc_by_sheen, '{}'::jsonb)
      ) ORDER BY c.category, c.sort_order, c.name), '[]'::jsonb)
      FROM public.field_tools_catalog_items c
      WHERE c.active
        AND c.section = 'paint_product'
        AND public.is_approved_user(auth.uid())
    ),
    'sheens', (
      SELECT coalesce(jsonb_agg(c.name ORDER BY c.sort_order, c.name), '[]'::jsonb)
      FROM public.field_tools_catalog_items c
      WHERE c.active
        AND c.section = 'sheen'
        AND public.is_approved_user(auth.uid())
    )
  );
$$;
