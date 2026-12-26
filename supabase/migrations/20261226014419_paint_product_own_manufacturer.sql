-- A paint product can keep its selling vendor and still name its own manufacturer.
-- Zinsser primers are sold by Dunn Edwards, PPG, and Sherwin Williams.

ALTER TABLE public.field_tools_catalog_items
  ADD COLUMN IF NOT EXISTS product_manufacturer text NOT NULL DEFAULT '';

COMMENT ON COLUMN public.field_tools_catalog_items.product_manufacturer IS
  'Own manufacturer when this product is not made by the paint vendor. Blank uses the vendor.';

UPDATE public.field_tools_catalog_items
SET product_manufacturer = 'Zinsser'
WHERE section = 'paint_product'
  AND name ILIKE 'Zinsser%'
  AND btrim(product_manufacturer) = '';

DELETE FROM public.product_sheet_library AS extra
USING public.product_sheet_library AS kept
WHERE extra.product ILIKE 'Zinsser%'
  AND kept.product = extra.product
  AND kept.kind = extra.kind
  AND kept.content_hash = extra.content_hash
  AND lower(btrim(kept.finish_type)) = lower(btrim(extra.finish_type))
  AND extra.id > kept.id;

UPDATE public.product_sheet_library
SET manufacturer = 'Zinsser'
WHERE product ILIKE 'Zinsser%'
  AND lower(btrim(manufacturer)) <> 'zinsser';

CREATE OR REPLACE FUNCTION public.save_paint_product_manufacturer(p_id uuid, p_manufacturer text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  product_name text;
  next_manufacturer text := btrim(coalesce(p_manufacturer, ''));
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  UPDATE public.field_tools_catalog_items
  SET product_manufacturer = next_manufacturer
  WHERE id = p_id
    AND section = 'paint_product'
    AND active
  RETURNING name INTO product_name;

  IF product_name IS NULL THEN
    RAISE EXCEPTION 'Paint product not found';
  END IF;

  IF next_manufacturer = '' THEN
    RETURN;
  END IF;

  DELETE FROM public.product_sheet_library AS extra
  USING public.product_sheet_library AS kept
  WHERE lower(btrim(extra.product)) = lower(btrim(product_name))
    AND lower(btrim(kept.product)) = lower(btrim(product_name))
    AND kept.kind = extra.kind
    AND kept.content_hash = extra.content_hash
    AND lower(btrim(kept.finish_type)) = lower(btrim(extra.finish_type))
    AND extra.id > kept.id;

  UPDATE public.product_sheet_library
  SET manufacturer = next_manufacturer
  WHERE lower(btrim(product)) = lower(btrim(product_name))
    AND lower(btrim(manufacturer)) <> lower(next_manufacturer);
END;
$$;

REVOKE ALL ON FUNCTION public.save_paint_product_manufacturer(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_paint_product_manufacturer(uuid, text) TO authenticated;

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
        'voc_by_sheen', coalesce(c.voc_by_sheen, '{}'::jsonb),
        'product_manufacturer', nullif(btrim(c.product_manufacturer), '')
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
