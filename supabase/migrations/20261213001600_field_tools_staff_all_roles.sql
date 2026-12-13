-- Job setup foreman picker lists every active Field Tools profile, not only the foreman role.

CREATE OR REPLACE FUNCTION public.list_field_tools_staff_for_jobflow()
RETURNS TABLE (
  id uuid,
  person_id uuid,
  name text,
  email text,
  role text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    ftp.id,
    ftp.person_id,
    trim(ftp.name),
    trim(ftp.email),
    ftp.role
  FROM public.field_tools_profiles ftp
  WHERE ftp.active = true
    AND public.is_approved_user(auth.uid())
  ORDER BY lower(trim(ftp.name));
$$;

COMMENT ON FUNCTION public.list_field_tools_staff_for_jobflow IS
  'Approved JobFlow users: every active Field Tools profile for project staff pickers.';
