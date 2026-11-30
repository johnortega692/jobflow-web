-- A null outcome made `false OR NULL` pass the CHECK, so a pricing row could store a CO number.
-- coalesce turns that into a real false.

alter table public.change_order_requests
  drop constraint change_order_requests_co_only_when_approved,
  drop constraint change_order_requests_approved_amount_when_approved,
  drop constraint change_order_requests_approval_date_when_approved,
  drop constraint change_order_requests_stop_clear_when_closed;

alter table public.change_order_requests
  add constraint change_order_requests_co_only_when_approved check (
    coalesce(outcome, '') in ('approved', 'approved_as_noted')
    or btrim(co_number) = ''
  ),
  add constraint change_order_requests_approved_amount_when_approved check (
    coalesce(outcome, '') in ('approved', 'approved_as_noted')
    or approved_amount is null
  ),
  add constraint change_order_requests_approval_date_when_approved check (
    coalesce(outcome, '') in ('approved', 'approved_as_noted')
    or approval_date is null
  ),
  add constraint change_order_requests_stop_clear_when_closed check (
    stop_cleared_at is null
    or coalesce(outcome, '') in ('rejected', 'void')
  );

revoke truncate, trigger, references on table public.change_order_requests from authenticated;
