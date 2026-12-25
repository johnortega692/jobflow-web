-- Require a signed-in approved JobFlow user for extra-work numbering
-- and for syncing a project start date into Manpower.
-- Nested SECURITY DEFINER callers already check the same approved user.

create or replace function public.next_ewo_number(p_project_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  clean text;
  v_tag text;
  v_rest text;
  ewo_mark text := '-EWO';
  v_max int := 0;
  v_n int;
  v_pos int;
begin
  if auth.uid() is null or not public.is_approved_user(auth.uid()) then
    raise exception 'Not allowed';
  end if;

  if p_project_id is null then
    return '001';
  end if;

  select public.field_tools_po_normalize_job_code(job_number) into clean
  from public.projects
  where id = p_project_id;
  perform pg_advisory_xact_lock(hashtext('ewo-seq:' || upper(coalesce(nullif(clean, ''), p_project_id::text))));

  for v_n in
    select nullif(regexp_replace(ewo_number, '[^0-9]', '', 'g'), '')::int
    from public.work_orders
    where project_id = p_project_id
    union all
    select nullif(tag_number, '')::int
    from public.field_tools_extra_work_tags
    where project_id = p_project_id
      and tag_number ~ '^[0-9]+$'
  loop
    if v_n is not null and v_n > v_max then
      v_max := v_n;
    end if;
  end loop;

  for v_tag in
    select upper(trim(tag_number))
    from public.field_tools_extra_work_tags
    where project_id = p_project_id
  loop
    v_pos := position(ewo_mark in v_tag);
    if v_pos > 0 then
      v_rest := substr(v_tag, v_pos + length(ewo_mark));
    elsif v_tag ~ '^AWA-.+-[0-9]+$' then
      v_rest := regexp_replace(v_tag, '^AWA-.*-', '');
    else
      continue;
    end if;
    if v_rest !~ '^[0-9]+$' then
      continue;
    end if;
    v_n := v_rest::int;
    if v_n > v_max then
      v_max := v_n;
    end if;
  end loop;

  return pg_catalog.lpad((v_max + 1)::text, 3, '0');
end;
$$;

create or replace function public.sync_project_start_date_to_manpower(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_start_date text;
begin
  if uid is null or not public.is_approved_user(uid) then
    raise exception 'Not authorized';
  end if;

  select public.jobflow_project_start_date(p.data)
  into v_start_date
  from public.projects p
  where p.id = p_project_id;

  if not found then
    raise exception 'Project not found';
  end if;

  update public.manpower_hours_jobs
  set start_date = coalesce(v_start_date, ''), updated_at = now()
  where project_id = p_project_id;
end;
$$;

revoke execute on function public.next_ewo_number(uuid) from public, anon;
revoke execute on function public.sync_project_start_date_to_manpower(uuid) from public, anon;

grant execute on function public.next_ewo_number(uuid) to authenticated, service_role;
grant execute on function public.sync_project_start_date_to_manpower(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
