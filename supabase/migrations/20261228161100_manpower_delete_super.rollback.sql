-- Undo super delete. Leaves crew log super_id nullable with ON DELETE SET NULL
-- so deleted-account history can stay.

drop function if exists public.manpower_admin_delete_super(uuid, uuid);
drop function if exists manpower_api.admin_delete_super(uuid, uuid);

notify pgrst, 'reload schema';
