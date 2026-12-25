-- Close internal helpers that browsers do not call directly.
-- Keep the pre-login helpers open: company name, device-check mode, force-update time.
-- Keep job_number_hidden executable by signed-in JobFlow users because order
-- and receipt row policies call it. Edge functions still use the service role.

revoke execute on function public.field_tools_job_number_hidden(text) from public, anon;
grant execute on function public.field_tools_job_number_hidden(text) to authenticated, service_role;

revoke execute on function public.field_tools_po_highest_issued(text) from public, anon, authenticated;
grant execute on function public.field_tools_po_highest_issued(text) to service_role;

revoke execute on function public.field_tools_profile_can_access_project(uuid, uuid) from public, anon, authenticated;
grant execute on function public.field_tools_profile_can_access_project(uuid, uuid) to service_role;

revoke execute on function public.field_tools_refresh_order_email_status(uuid) from public, anon, authenticated;
grant execute on function public.field_tools_refresh_order_email_status(uuid) to service_role;

revoke execute on function public.field_tools_safety_pin_is_open(uuid) from public, anon, authenticated;
grant execute on function public.field_tools_safety_pin_is_open(uuid) to service_role;

revoke execute on function public.field_tools_tailgate_current_topic_id() from public, anon, authenticated;
grant execute on function public.field_tools_tailgate_current_topic_id() to service_role;

notify pgrst, 'reload schema';
