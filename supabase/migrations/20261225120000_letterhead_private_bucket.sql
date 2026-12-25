-- Letterhead logos stay readable to approved JobFlow users.
-- Field Tools and public sign pages load the logo through a checked edge function.

update storage.buckets
set public = false
where id = 'letterhead';

drop policy if exists "letterhead_public_read" on storage.objects;

drop policy if exists "letterhead_select_approved" on storage.objects;
create policy "letterhead_select_approved" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'letterhead'
    and public.is_approved_user(auth.uid())
  );
