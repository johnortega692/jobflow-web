-- Edited Word or PDF files uploaded back onto a paint meeting.

insert into storage.buckets (id, name, public, file_size_limit)
values ('meeting-files', 'meeting-files', false, 20971520)
on conflict (id) do update
set file_size_limit = excluded.file_size_limit;

drop policy if exists "meeting_files_select" on storage.objects;
create policy "meeting_files_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'meeting-files' and public.is_approved_user());

drop policy if exists "meeting_files_insert" on storage.objects;
create policy "meeting_files_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'meeting-files' and public.is_approved_user());

drop policy if exists "meeting_files_update" on storage.objects;
create policy "meeting_files_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'meeting-files' and public.is_approved_user())
  with check (bucket_id = 'meeting-files' and public.is_approved_user());

drop policy if exists "meeting_files_delete" on storage.objects;
create policy "meeting_files_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'meeting-files' and public.is_approved_user());
