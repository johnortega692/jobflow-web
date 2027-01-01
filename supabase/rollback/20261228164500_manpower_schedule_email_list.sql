-- Remove only the schedule email list objects added by
-- 20261228164500_manpower_schedule_email_list.sql.
-- Leaves existing tables, functions, holiday audit rows, and browser-saved addresses.

drop function if exists public.manpower_admin_remove_schedule_email(uuid, uuid);
drop function if exists public.manpower_admin_edit_schedule_email(uuid, uuid, text, text);
drop function if exists public.manpower_admin_add_schedule_email(uuid, text, text);
drop function if exists public.manpower_list_schedule_email_list(uuid);

drop function if exists manpower_api.admin_remove_schedule_email(uuid, uuid);
drop function if exists manpower_api.admin_edit_schedule_email(uuid, uuid, text, text);
drop function if exists manpower_api.admin_add_schedule_email(uuid, text, text);
drop function if exists manpower_api.list_schedule_email_list(uuid);
drop function if exists manpower_api.normalize_schedule_email(text);
drop function if exists manpower_api.normalize_schedule_email_name(text);

drop table if exists public.manpower_schedule_email_list;

notify pgrst, 'reload schema';
