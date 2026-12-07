alter table public.change_order_requests
  add column if not exists is_tag boolean not null default false;

comment on column public.change_order_requests.is_tag is
  'Work is already done and payment is still pending.';
