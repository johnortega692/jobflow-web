-- VOC (g/L) can differ by sheen on the same paint product.
-- voc stays the product-wide value. voc_by_sheen overrides it per sheen.
-- A missing key uses voc. An empty string is blank for that sheen.

ALTER TABLE public.field_tools_catalog_items
  ADD COLUMN IF NOT EXISTS voc_by_sheen jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.field_tools_catalog_items.voc_by_sheen IS
  'VOC in g/L keyed by sheen name. A missing key uses voc. An empty string is blank for that sheen.';

CREATE OR REPLACE FUNCTION public.save_paint_product_sheen_voc(p_id uuid, p_sheen text, p_voc text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sheen text := btrim(coalesce(p_sheen, ''));
  next text := btrim(coalesce(p_voc, ''));
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  IF sheen = '' THEN
    UPDATE public.field_tools_catalog_items
    SET voc = nullif(next, '')
    WHERE id = p_id
      AND section = 'paint_product'
      AND active;
  ELSE
    UPDATE public.field_tools_catalog_items
    SET voc_by_sheen = jsonb_set(
      coalesce(voc_by_sheen, '{}'::jsonb),
      ARRAY[sheen],
      to_jsonb(next),
      true
    )
    WHERE id = p_id
      AND section = 'paint_product'
      AND active;
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paint product not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_paint_product_sheen_voc(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_paint_product_sheen_voc(uuid, text, text) TO authenticated;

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
