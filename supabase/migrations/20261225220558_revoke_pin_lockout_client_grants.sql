-- PIN lockout rows are written only by SECURITY DEFINER login helpers.
-- Client roles do not need table access. Row security stays on.

revoke all on table public.field_tools_pin_attempts from public;
revoke all on table public.field_tools_pin_attempts from anon;
revoke all on table public.field_tools_pin_attempts from authenticated;

alter table public.field_tools_pin_attempts enable row level security;
