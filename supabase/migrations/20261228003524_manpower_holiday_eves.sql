-- Add Thanksgiving Eve, Christmas Eve, and New Year's Eve as built-in Dispatch holidays.
-- Based on the live holiday key checks and functions. Nothing else changes.
-- Dates stay in the app. These keys default to Note only.

alter table public.manpower_holiday_modes
  drop constraint manpower_holiday_modes_key_check;

alter table public.manpower_holiday_modes
  add constraint manpower_holiday_modes_key_check check (
    holiday_key in (
      'new_years',
      'mlk',
      'washingtons_birthday',
      'memorial',
      'juneteenth',
      'independence',
      'labor',
      'columbus',
      'veterans',
      'thanksgiving',
      'day_after_thanksgiving',
      'christmas',
      'thanksgiving_eve',
      'christmas_eve',
      'new_years_eve'
    )
  );

alter table public.manpower_holiday_day_off_overrides
  drop constraint manpower_holiday_day_off_overrides_key_check;

alter table public.manpower_holiday_day_off_overrides
  add constraint manpower_holiday_day_off_overrides_key_check check (
    holiday_key in (
      'new_years',
      'mlk',
      'washingtons_birthday',
      'memorial',
      'juneteenth',
      'independence',
      'labor',
      'columbus',
      'veterans',
      'thanksgiving',
      'day_after_thanksgiving',
      'christmas',
      'thanksgiving_eve',
      'christmas_eve',
      'new_years_eve'
    )
  );

create or replace function manpower_api.builtin_holiday_key_ok(p_key text)
returns boolean
language sql
immutable
set search_path = public, manpower_api
as $$
  select coalesce(
    p_key in (
      'new_years',
      'mlk',
      'washingtons_birthday',
      'memorial',
      'juneteenth',
      'independence',
      'labor',
      'columbus',
      'veterans',
      'thanksgiving',
      'day_after_thanksgiving',
      'christmas',
      'thanksgiving_eve',
      'christmas_eve',
      'new_years_eve'
    ),
    false
  );
$$;

create or replace function manpower_api.list_holiday_settings(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, manpower_api
as $$
begin
  perform manpower_api.require_viewer(p_token);
  return jsonb_build_object(
    'modes', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'holiday_key', keys.holiday_key,
            'mode', coalesce(saved.mode, manpower_api.builtin_holiday_default_mode(keys.holiday_key)),
            'is_default', saved.holiday_key is null
          )
          order by keys.sort_order
        ),
        '[]'::jsonb
      )
      from (
        values
          ('new_years', 1),
          ('mlk', 2),
          ('washingtons_birthday', 3),
          ('memorial', 4),
          ('juneteenth', 5),
          ('independence', 6),
          ('labor', 7),
          ('columbus', 8),
          ('veterans', 9),
          ('thanksgiving', 10),
          ('day_after_thanksgiving', 11),
          ('christmas', 12),
          ('thanksgiving_eve', 13),
          ('christmas_eve', 14),
          ('new_years_eve', 15)
      ) as keys(holiday_key, sort_order)
      left join public.manpower_holiday_modes saved on saved.holiday_key = keys.holiday_key
    ),
    'day_off_overrides', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'holiday_key', o.holiday_key,
            'holiday_year', o.holiday_year,
            'day_off', o.day_off
          )
          order by o.holiday_year, o.day_off, o.holiday_key
        ),
        '[]'::jsonb
      )
      from public.manpower_holiday_day_off_overrides o
    ),
    'custom_holidays', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', h.id,
            'name', h.name,
            'holiday_date', h.holiday_date,
            'mode', h.mode
          )
          order by h.holiday_date, h.name
        ),
        '[]'::jsonb
      )
      from public.manpower_custom_holidays h
    ),
    'ddo_dates', (
      select coalesce(
        jsonb_agg(d.ddo_date order by d.ddo_date),
        '[]'::jsonb
      )
      from public.manpower_ddo_dates d
    )
  );
end;
$$;

notify pgrst, 'reload schema';
