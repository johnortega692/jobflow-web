-- Field view can set the startup Warranty timer and mark it completed.
-- Other checklist rows are left as stored.

create or replace function public.field_view_save_startup_warranty(
  p_project_id uuid,
  p_due_date text,
  p_complete boolean,
  p_user_name text default 'Field view',
  p_caller_id uuid default null,
  p_session_token text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ft_profile uuid;
  v_data jsonb;
  v_items jsonb;
  v_next jsonb := '[]'::jsonb;
  v_item jsonb;
  v_found boolean := false;
  v_due text;
  v_complete boolean;
  v_summary text;
  v_actor text;
begin
  perform public.field_view_require_access(p_caller_id, p_session_token);
  v_ft_profile := public.field_tools_valid_session_profile_id(p_caller_id, p_session_token);
  if v_ft_profile is not null
     and not public.field_tools_profile_can_access_project(v_ft_profile, p_project_id) then
    raise exception 'Access denied' using errcode = 'P0001';
  end if;

  if p_project_id is null then
    raise exception 'project_id required';
  end if;

  if public.project_hidden_from_field_apps(p_project_id) then
    raise exception 'Project not available';
  end if;

  v_due := nullif(trim(coalesce(p_due_date, '')), '');
  if v_due is not null and v_due !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Warranty timer must be a date';
  end if;
  v_complete := coalesce(p_complete, false);
  v_actor := coalesce(nullif(trim(p_user_name), ''), 'Field view');

  select data into v_data from public.projects where id = p_project_id for update;
  if not found then
    raise exception 'Project not found';
  end if;

  v_items := coalesce(v_data->'startup_items'->'items', '[]'::jsonb);
  if jsonb_typeof(v_items) <> 'array' then
    v_items := '[]'::jsonb;
  end if;

  for v_item in select value from jsonb_array_elements(v_items)
  loop
    if coalesce(v_item->>'id', '') = 'warranty' then
      v_found := true;
      v_item := v_item || jsonb_build_object(
        'enabled', true,
        'dueDate', coalesce(to_jsonb(v_due), 'null'::jsonb),
        'complete', v_complete,
        'completedBy', case when v_complete then to_jsonb(v_actor) else 'null'::jsonb end,
        'completedAt', case
          when v_complete then to_jsonb(to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
          else 'null'::jsonb
        end
      );
    end if;
    v_next := v_next || jsonb_build_array(v_item);
  end loop;

  if not v_found then
    v_next := v_next || jsonb_build_array(jsonb_build_object(
      'id', 'warranty',
      'group', 'contract_compliance',
      'label', 'Warranty',
      'source', 'manual',
      'blocking', false,
      'dueDate', coalesce(to_jsonb(v_due), 'null'::jsonb),
      'dueDateOverride', false,
      'enabled', true,
      'complete', v_complete,
      'completedBy', case when v_complete then to_jsonb(v_actor) else 'null'::jsonb end,
      'completedAt', case
        when v_complete then to_jsonb(to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
        else 'null'::jsonb
      end
    ));
  end if;

  v_data := coalesce(v_data, '{}'::jsonb) || jsonb_build_object(
    'startup_items',
    jsonb_build_object('version', 2, 'items', v_next)
  );

  update public.projects
  set data = v_data,
      updated_at = now()
  where id = p_project_id;

  v_summary := case
    when v_complete then 'Warranty marked completed'
    when v_due is null then 'Warranty returned to standby'
    else 'Warranty timer set'
  end;

  insert into public.project_activity (project_id, user_id, user_name, action, summary)
  values (
    p_project_id,
    null,
    v_actor,
    'startup_checklist_updated',
    v_summary
  );
end;
$$;

revoke all on function public.field_view_save_startup_warranty(uuid, text, boolean, text, uuid, text) from public;
grant execute on function public.field_view_save_startup_warranty(uuid, text, boolean, text, uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
