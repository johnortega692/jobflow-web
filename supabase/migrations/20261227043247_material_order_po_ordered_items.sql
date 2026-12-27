-- Snapshot the line items issued with a JobFlow material-order PO.

ALTER TABLE public.jobflow_material_order_pos
  ADD COLUMN IF NOT EXISTS ordered_items jsonb NOT NULL DEFAULT '[]'::jsonb;

NOTIFY pgrst, 'reload schema';
