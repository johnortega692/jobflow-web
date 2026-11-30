-- The profile screen already requires an admin or super before it saves a PIN.
-- This stops a direct call from changing a PIN without that check.

revoke execute on function public.org_set_pin(uuid, text) from public, anon, authenticated;
