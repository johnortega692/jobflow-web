-- Close internal SECURITY DEFINER helpers that the apps do not call directly.
-- Login, profile save, extra-work save, tailgate email, reminder cron, and
-- lockout mail keep working because those paths are security definer or service role.

revoke execute on function public.org_sync_identity(uuid, text, text, text, boolean)
  from public, anon, authenticated;
revoke execute on function public.org_pin_in_use(text, uuid)
  from public, anon, authenticated;
revoke execute on function public.pin_apply_failed_login(text, text)
  from public, anon, authenticated;
revoke execute on function public.pin_clear_failed_login(text, text)
  from public, anon, authenticated;
revoke execute on function public.pin_lockout_enqueue(text, text, text)
  from public, anon, authenticated;
revoke execute on function public.pin_lockout_error_message(text, text)
  from public, anon, authenticated;
revoke execute on function public.pin_lockout_list_pending()
  from public, anon, authenticated;
revoke execute on function public.pin_lockout_mark_notified(uuid[])
  from public, anon, authenticated;
revoke execute on function public.pin_security_admin_emails()
  from public, anon, authenticated;
revoke execute on function public.field_tools_link_incomplete_digest()
  from public, anon, authenticated;
revoke execute on function public.field_tools_tailgate_meeting_packet(uuid)
  from public, anon, authenticated;
revoke execute on function public.field_tools_invoke_link_reminders()
  from public, anon, authenticated;
revoke execute on function public.company_manpower_active_crew_count()
  from public, anon, authenticated;
revoke execute on function public.company_manpower_active_projects_json()
  from public, anon, authenticated;
revoke execute on function public.company_manpower_workload_json(date, date)
  from public, anon, authenticated;
revoke execute on function public.next_extra_work_tag_number(text)
  from public, anon, authenticated;

grant execute on function public.org_sync_identity(uuid, text, text, text, boolean) to service_role;
grant execute on function public.org_pin_in_use(text, uuid) to service_role;
grant execute on function public.pin_apply_failed_login(text, text) to service_role;
grant execute on function public.pin_clear_failed_login(text, text) to service_role;
grant execute on function public.pin_lockout_enqueue(text, text, text) to service_role;
grant execute on function public.pin_lockout_error_message(text, text) to service_role;
grant execute on function public.pin_lockout_list_pending() to service_role;
grant execute on function public.pin_lockout_mark_notified(uuid[]) to service_role;
grant execute on function public.pin_security_admin_emails() to service_role;
grant execute on function public.field_tools_link_incomplete_digest() to service_role;
grant execute on function public.field_tools_tailgate_meeting_packet(uuid) to service_role;
grant execute on function public.field_tools_invoke_link_reminders() to service_role;
grant execute on function public.company_manpower_active_crew_count() to service_role;
grant execute on function public.company_manpower_active_projects_json() to service_role;
grant execute on function public.company_manpower_workload_json(date, date) to service_role;
grant execute on function public.next_extra_work_tag_number(text) to service_role;

-- JobFlow still calls these while signed in. Unsigned callers lose access.
revoke execute on function public.get_company_manpower_active_crew()
  from public, anon;
revoke execute on function public.get_company_manpower_active_projects()
  from public, anon;
revoke execute on function public.get_company_manpower_workload(text, text)
  from public, anon;
grant execute on function public.get_company_manpower_active_crew() to authenticated, service_role;
grant execute on function public.get_company_manpower_active_projects() to authenticated, service_role;
grant execute on function public.get_company_manpower_workload(text, text) to authenticated, service_role;

create or replace function public.jobflow_preview_next_po_number(p_job_code text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  clean text;
  digits integer;
  highest integer;
  admin_next integer;
  seq integer;
begin
  if auth.uid() is not null and not public.is_approved_user(auth.uid()) then
    raise exception 'Not authorized';
  end if;

  clean := public.field_tools_po_normalize_job_code(p_job_code);

  select coalesce(s.po_seq_digits, 3) into digits
  from public.field_tools_order_settings s
  where s.id = 1;

  if digits is null then
    digits := 3;
  end if;

  highest := public.field_tools_po_highest_issued(clean);

  select j.next_seq into admin_next
  from public.field_tools_po_job_sequences j
  where j.job_code = clean;

  if admin_next is not null then
    seq := greatest(admin_next, highest + 1);
  else
    seq := highest + 1;
  end if;

  return clean || '-' || lpad(seq::text, digits, '0');
end;
$$;

create or replace function public.jobflow_ensure_po_sequence_past(p_job_code text, p_po_number text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text;
  parts text[];
  last_part text;
  seq integer;
  next_needed integer;
begin
  if auth.uid() is not null and not public.is_approved_user(auth.uid()) then
    raise exception 'Not authorized';
  end if;

  clean := public.field_tools_po_normalize_job_code(p_job_code);
  if p_po_number is null or trim(p_po_number) = '' then
    return;
  end if;

  parts := string_to_array(trim(p_po_number), '-');
  if array_length(parts, 1) < 2 then
    return;
  end if;

  last_part := parts[array_length(parts, 1)];
  seq := nullif(regexp_replace(last_part, '[^0-9]', '', 'g'), '')::integer;
  if seq is null then
    return;
  end if;

  next_needed := seq + 1;

  insert into public.field_tools_po_job_sequences (job_code, next_seq, updated_at)
  values (clean, next_needed, now())
  on conflict (job_code) do update set
    next_seq = greatest(public.field_tools_po_job_sequences.next_seq, excluded.next_seq),
    updated_at = now();
end;
$$;

create or replace function public.field_tools_next_po_number(p_job_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  clean text;
  digits integer;
  highest integer;
  admin_next integer;
  seq integer;
begin
  if auth.uid() is not null and not public.is_approved_user(auth.uid()) then
    raise exception 'Not authorized';
  end if;

  clean := public.field_tools_po_normalize_job_code(p_job_code);

  select coalesce(s.po_seq_digits, 3) into digits
  from public.field_tools_order_settings s
  where s.id = 1;

  highest := public.field_tools_po_highest_issued(clean);

  select j.next_seq into admin_next
  from public.field_tools_po_job_sequences j
  where j.job_code = clean
  for update;

  if admin_next is not null then
    seq := greatest(admin_next, highest + 1);
  else
    seq := highest + 1;
  end if;

  insert into public.field_tools_po_job_sequences (job_code, next_seq, updated_at)
  values (clean, seq + 1, now())
  on conflict (job_code) do update set
    next_seq = excluded.next_seq,
    updated_at = now();

  return clean || '-' || lpad(seq::text, digits, '0');
end;
$$;

create or replace function public.list_done_project_ids()
returns setof uuid
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_approved_user(auth.uid()) then
    raise exception 'Not authorized';
  end if;

  return query
  select s.project_id
  from public.manpower_project_status s
  where s.is_done;
end;
$$;

create or replace function public.project_is_done(p_project_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_approved_user(auth.uid()) then
    raise exception 'Not authorized';
  end if;

  return exists (
    select 1
    from public.manpower_project_status s
    where s.project_id = p_project_id and s.is_done
  );
end;
$$;

revoke execute on function public.jobflow_preview_next_po_number(text)
  from public, anon;
revoke execute on function public.jobflow_ensure_po_sequence_past(text, text)
  from public, anon;
revoke execute on function public.field_tools_next_po_number(text)
  from public, anon;
revoke execute on function public.list_done_project_ids()
  from public, anon;
revoke execute on function public.project_is_done(uuid)
  from public, anon;

grant execute on function public.jobflow_preview_next_po_number(text) to authenticated, service_role;
grant execute on function public.jobflow_ensure_po_sequence_past(text, text) to authenticated, service_role;
grant execute on function public.field_tools_next_po_number(text) to authenticated, service_role;
grant execute on function public.list_done_project_ids() to authenticated, service_role;
grant execute on function public.project_is_done(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
