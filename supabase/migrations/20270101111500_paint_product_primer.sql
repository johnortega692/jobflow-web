-- JobFlow Settings can set the default primer on a finish, the same way it sets the top coat.

CREATE OR REPLACE FUNCTION public.save_paint_product_primer(p_id uuid, p_primer_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  IF p_primer_id IS NOT NULL AND p_primer_id = p_id THEN
    RAISE EXCEPTION 'A product cannot be its own primer';
  END IF;

  IF p_primer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.field_tools_catalog_items
    WHERE id = p_primer_id
      AND section = 'paint_product'
      AND active
      AND coalesce(is_primer, false)
  ) THEN
    RAISE EXCEPTION 'Primer not found';
  END IF;

  UPDATE public.field_tools_catalog_items
  SET paired_primer_id = p_primer_id
  WHERE id = p_id
    AND section = 'paint_product'
    AND active
    AND NOT coalesce(is_primer, false);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paint product not found';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_paint_product_primer(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_paint_product_primer(uuid, uuid) TO authenticated;
