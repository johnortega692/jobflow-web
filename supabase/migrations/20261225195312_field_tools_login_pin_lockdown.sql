-- Close the original PIN-only login RPC.
-- Field Tools and Field View sign in through field-tools-device-login,
-- which calls field_tools_login_pin_v2 with the service role.
-- v2 still calls field_tools_login_pin internally because it runs as owner.

revoke execute on function public.field_tools_login_pin(text) from public, anon, authenticated;

notify pgrst, 'reload schema';
