-- Paint schedule import drafts and completed imports.
-- Adds new objects only. Does not alter public.projects or its policies.
-- Do not apply until reviewed.

create table if not exists public.paint_schedule_imports (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  status text not null check (status in ('draft', 'completed')),
  revision integer not null default 1 check (revision >= 1),
  payload jsonb not null default '{}'::jsonb,
  image_path text,
  image_media_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_by uuid default auth.uid(),
  completed_at timestamptz
);

create unique index if not exists paint_schedule_imports_one_open_draft
  on public.paint_schedule_imports (project_id)
  where status = 'draft';

create index if not exists paint_schedule_imports_project_completed
  on public.paint_schedule_imports (project_id, completed_at desc)
  where status = 'completed';

create or replace function public.paint_schedule_imports_set_actor()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.updated_by := auth.uid();
  else
    new.created_by := old.created_by;
    new.updated_by := auth.uid();
  end if;
  return new;
end;
$$;

revoke all on function public.paint_schedule_imports_set_actor() from public, anon;
grant execute on function public.paint_schedule_imports_set_actor() to authenticated;

drop trigger if exists paint_schedule_imports_set_actor on public.paint_schedule_imports;
create trigger paint_schedule_imports_set_actor
  before insert or update on public.paint_schedule_imports
  for each row execute function public.paint_schedule_imports_set_actor();

drop trigger if exists paint_schedule_imports_set_updated_at on public.paint_schedule_imports;
create trigger paint_schedule_imports_set_updated_at
  before update on public.paint_schedule_imports
  for each row execute function public.set_updated_at();

alter table public.paint_schedule_imports enable row level security;

revoke all on table public.paint_schedule_imports from public, anon;
grant select, insert, update, delete on table public.paint_schedule_imports to authenticated;

drop policy if exists "paint_schedule_imports_select" on public.paint_schedule_imports;
create policy "paint_schedule_imports_select" on public.paint_schedule_imports
  for select to authenticated
  using (public.is_approved_user(auth.uid()));

drop policy if exists "paint_schedule_imports_insert" on public.paint_schedule_imports;
create policy "paint_schedule_imports_insert" on public.paint_schedule_imports
  for insert to authenticated
  with check (public.is_approved_user(auth.uid()));

drop policy if exists "paint_schedule_imports_update" on public.paint_schedule_imports;
create policy "paint_schedule_imports_update" on public.paint_schedule_imports
  for update to authenticated
  using (public.is_approved_user(auth.uid()))
  with check (public.is_approved_user(auth.uid()));

drop policy if exists "paint_schedule_imports_delete" on public.paint_schedule_imports;
create policy "paint_schedule_imports_delete" on public.paint_schedule_imports
  for delete to authenticated
  using (public.is_approved_user(auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'paint-schedule-imports',
  'paint-schedule-imports',
  false,
  3500000,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/bmp',
    'image/tiff',
    'image/heic',
    'image/heif',
    'image/avif',
    'image/x-icon'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "paint_schedule_imports_storage_select" on storage.objects;
create policy "paint_schedule_imports_storage_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'paint-schedule-imports'
    and public.is_approved_user(auth.uid())
  );

drop policy if exists "paint_schedule_imports_storage_insert" on storage.objects;
create policy "paint_schedule_imports_storage_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'paint-schedule-imports'
    and public.is_approved_user(auth.uid())
  );

drop policy if exists "paint_schedule_imports_storage_update" on storage.objects;
create policy "paint_schedule_imports_storage_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'paint-schedule-imports'
    and public.is_approved_user(auth.uid())
  )
  with check (
    bucket_id = 'paint-schedule-imports'
    and public.is_approved_user(auth.uid())
  );

drop policy if exists "paint_schedule_imports_storage_delete" on storage.objects;
create policy "paint_schedule_imports_storage_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'paint-schedule-imports'
    and public.is_approved_user(auth.uid())
  );

-- Compare-and-swap write for projects.data. New function only; projects table and policies stay unchanged.
create or replace function public.update_project_data_if_match(
  p_project_id uuid,
  p_expected_data jsonb,
  p_next_data jsonb
)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  updated_count integer;
begin
  if not public.is_approved_user(auth.uid()) then
    raise exception 'Not allowed';
  end if;

  update public.projects
  set
    data = p_next_data,
    updated_by = auth.uid(),
    updated_at = now()
  where id = p_project_id
    and data is not distinct from p_expected_data;

  get diagnostics updated_count = row_count;
  return updated_count = 1;
end;
$$;

revoke all on function public.update_project_data_if_match(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.update_project_data_if_match(uuid, jsonb, jsonb) to authenticated;

notify pgrst, 'reload schema';

-- Rollback (do not run with this migration):
-- Empty and delete the paint-schedule-imports bucket from the Supabase dashboard.
-- Do not delete storage.objects or storage.buckets from SQL.
-- drop function if exists public.update_project_data_if_match(uuid, jsonb, jsonb);
-- drop policy if exists "paint_schedule_imports_storage_delete" on storage.objects;
-- drop policy if exists "paint_schedule_imports_storage_update" on storage.objects;
-- drop policy if exists "paint_schedule_imports_storage_insert" on storage.objects;
-- drop policy if exists "paint_schedule_imports_storage_select" on storage.objects;
-- drop policy if exists "paint_schedule_imports_delete" on public.paint_schedule_imports;
-- drop policy if exists "paint_schedule_imports_update" on public.paint_schedule_imports;
-- drop policy if exists "paint_schedule_imports_insert" on public.paint_schedule_imports;
-- drop policy if exists "paint_schedule_imports_select" on public.paint_schedule_imports;
-- drop trigger if exists paint_schedule_imports_set_updated_at on public.paint_schedule_imports;
-- drop trigger if exists paint_schedule_imports_set_actor on public.paint_schedule_imports;
-- drop table if exists public.paint_schedule_imports;
-- drop function if exists public.paint_schedule_imports_set_actor();
-- notify pgrst, 'reload schema';
