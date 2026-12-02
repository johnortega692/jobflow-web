alter table public.change_order_requests
  add column if not exists hours numeric(10, 2);

alter table public.change_order_requests
  drop constraint if exists change_order_requests_hours_range;

alter table public.change_order_requests
  add constraint change_order_requests_hours_range
  check (hours is null or (hours >= 0 and hours <= 99999.99));

comment on column public.change_order_requests.hours is
  'Total hours from COR sheet cell H77.';
