-- One company copy of each Product Data sheet and SDS. Jobs store the path.

create table if not exists public.product_sheet_library (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  manufacturer text not null default '',
  product text not null default '',
  finish_type text not null default '',
  filename text not null default '',
  storage_path text not null,
  content_hash text not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint product_sheet_library_kind_check check (kind in ('product_data', 'sds')),
  constraint product_sheet_library_hash_check check (content_hash ~ '^[0-9a-f]{64}$')
);

create index if not exists product_sheet_library_hash_idx
  on public.product_sheet_library (content_hash);

create unique index if not exists product_sheet_library_identity_idx
  on public.product_sheet_library (
    content_hash,
    kind,
    lower(btrim(manufacturer)),
    lower(btrim(product)),
    lower(btrim(finish_type))
  );

comment on table public.product_sheet_library is
  'Shared Product Data and SDS files. storage_path points at one object in sds-files; several labels may share a hash.';

alter table public.product_sheet_library enable row level security;

drop policy if exists "product_sheet_library_select" on public.product_sheet_library;
create policy "product_sheet_library_select" on public.product_sheet_library
  for select to authenticated
  using ((select public.is_approved_user()));

drop policy if exists "product_sheet_library_insert" on public.product_sheet_library;
create policy "product_sheet_library_insert" on public.product_sheet_library
  for insert to authenticated
  with check ((select public.is_approved_user()));

drop policy if exists "product_sheet_library_update" on public.product_sheet_library;
create policy "product_sheet_library_update" on public.product_sheet_library
  for update to authenticated
  using ((select public.is_approved_user()))
  with check ((select public.is_approved_user()));

drop policy if exists "product_sheet_library_delete" on public.product_sheet_library;
create policy "product_sheet_library_delete" on public.product_sheet_library
  for delete to authenticated
  using ((select public.is_approved_user()));

revoke all on table public.product_sheet_library from public, anon;
grant select, insert, update, delete on table public.product_sheet_library to authenticated;
revoke truncate, trigger, references on table public.product_sheet_library from authenticated;
grant select, insert, update, delete on table public.product_sheet_library to service_role;
