-- When a note is still waiting, it moves to the bottom of the All notes list.
-- Older deferred notes rise as later ones are sent to the bottom.

alter table public.project_notes
  add column if not exists deferred_at timestamptz;
