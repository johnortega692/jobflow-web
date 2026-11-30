-- Table-level update grants were still covering the approval columns.
-- Office users can read their profile. Admins change access through admin functions.

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
