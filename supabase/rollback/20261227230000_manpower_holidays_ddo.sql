-- Removes only the Holidays and DDO objects added by
-- 20261227230000_manpower_holidays_ddo.sql.
-- Does not touch existing Dispatch tables or functions.

drop function if exists public.manpower_list_holiday_settings(uuid);
drop function if exists public.manpower_admin_set_holiday_mode(uuid, text, text);
drop function if exists public.manpower_admin_set_holiday_day_off(uuid, text, integer, date);
drop function if exists public.manpower_admin_upsert_custom_holiday(uuid, text, date, text, uuid);
drop function if exists public.manpower_admin_delete_custom_holiday(uuid, uuid);
drop function if exists public.manpower_admin_import_ddo_dates(uuid, date[]);
drop function if exists public.manpower_admin_delete_ddo_date(uuid, date);
drop function if exists public.manpower_admin_list_holiday_audit(uuid, integer);

drop function if exists manpower_api.list_holiday_settings(uuid);
drop function if exists manpower_api.admin_set_holiday_mode(uuid, text, text);
drop function if exists manpower_api.admin_set_holiday_day_off(uuid, text, integer, date);
drop function if exists manpower_api.admin_upsert_custom_holiday(uuid, text, date, text, uuid);
drop function if exists manpower_api.admin_delete_custom_holiday(uuid, uuid);
drop function if exists manpower_api.admin_import_ddo_dates(uuid, date[]);
drop function if exists manpower_api.admin_delete_ddo_date(uuid, date);
drop function if exists manpower_api.admin_list_holiday_audit(uuid, integer);
drop function if exists manpower_api.log_holiday_change(uuid, text, text, text, text, text);
drop function if exists manpower_api.builtin_holiday_default_mode(text);
drop function if exists manpower_api.builtin_holiday_key_ok(text);

drop table if exists public.manpower_holiday_audit_log;
drop table if exists public.manpower_ddo_dates;
drop table if exists public.manpower_custom_holidays;
drop table if exists public.manpower_holiday_day_off_overrides;
drop table if exists public.manpower_holiday_modes;

notify pgrst, 'reload schema';
