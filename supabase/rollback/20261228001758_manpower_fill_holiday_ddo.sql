-- Removes only the fill functions added by
-- 20261228001758_manpower_fill_holiday_ddo.sql.
-- Does not touch existing Dispatch tables or functions.

drop function if exists public.manpower_fill_holiday_ddo(uuid, uuid, date, text);
drop function if exists manpower_api.fill_holiday_ddo(uuid, uuid, date, text);

notify pgrst, 'reload schema';
