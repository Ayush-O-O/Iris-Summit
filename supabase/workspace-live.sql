begin;
-- Password-only access is an explicit IRIS policy change. All session and role checks remain.
create or replace function public.iris_portal_access(portal text) returns boolean language sql security definer set search_path='' as $$
select exists(
 select 1 from iris_private.staff_members m join auth.users u on u.id=m.id join auth.sessions s on s.user_id=u.id
 where m.id=auth.uid() and m.enabled and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now()) and s.id::text=auth.jwt()->>'session_id'
 and s.created_at>=m.session_after and (s.not_after is null or s.not_after>now())
 and (case portal
 when 'admin' then m.role='owner' and m.division='secretariat' and exists(select 1 from iris_private.admins a where a.user_id=u.id and lower(a.email)=lower(u.email))
 when 'staff' then m.division in ('secretariat','advisory','usg','ca')
 when 'ambassador' then m.division='ca'
 when 'chair-scoring' then m.division='eb'
 else false end)
);
$$;
revoke all on function public.iris_portal_access(text) from public,anon,authenticated;
grant execute on function public.iris_portal_access(text) to authenticated;
-- Existing admin RPCs must enforce active membership even if called directly.
create or replace function iris_private.require_admin() returns void language plpgsql set search_path='' as $$
begin
 if not public.iris_portal_access('admin')
 then raise insufficient_privilege using message='Access denied'; end if;
end $$;
create or replace function public.iris_staff_dispatch(uid uuid,sid uuid,op text,p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 m iris_private.staff_members; target iris_private.staff_members; task iris_private.staff_tasks;
 result jsonb; ids uuid[]; target_id uuid; ticket uuid; n int;
 today date:=(now() at time zone 'Asia/Kolkata')::date;
 from_date date; to_date date; bucket_at timestamptz:=date_trunc('minute',now());
begin
 select sm.* into m from iris_private.staff_members sm join auth.users au on au.id=sm.id
 where sm.id=uid and sm.enabled and au.email_confirmed_at is not null and au.deleted_at is null
 and (au.banned_until is null or au.banned_until<=now())
 and exists(select 1 from auth.sessions s where s.id=sid and s.user_id=uid
   and s.created_at>=sm.session_after and (s.not_after is null or s.not_after>now()));
 if m.id is null then raise exception 'Staff access denied' using errcode='42501'; end if;
 if m.role='owner' and not exists(select 1 from iris_private.admins a join auth.users u on lower(a.email)=lower(u.email) where u.id=m.id and (a.user_id is null or a.user_id=u.id)) then
   raise exception 'Staff access denied' using errcode='42501';
 end if;
 if (m.division='eb' and op not in ('portal_me','password_begin')) or (m.division='ca' and op not in ('me','snapshot','portal_me','password_begin','tasks','task_update')) then raise insufficient_privilege using message='Portal access denied'; end if;
 if m.reset_state='resetting' then raise exception 'Reset in progress' using errcode='42501'; end if;
 if m.reset_state='change_required' and op not in ('me','snapshot','portal_me','password_begin') then
   raise exception 'Change temporary password first' using errcode='42501';
 end if;
 insert into iris_private.staff_rate(member,bucket,hits) values(uid,bucket_at,1)
 on conflict(member) do update set hits=case when staff_rate.bucket=excluded.bucket then staff_rate.hits+1 else 1 end,bucket=excluded.bucket
 returning hits into n;
 if n>100 then raise exception 'Too many staff requests' using errcode='P0001'; end if;

 if op='portal_me' then
  if (p->>'portal'='ambassador' and m.division='ca') or (p->>'portal'='chair-scoring' and m.division='eb') then
    return jsonb_build_object('name',m.name,'department',m.department,'designation',m.designation,'division',m.division,'referralCode',m.referral_code,'resetRequired',m.reset_state='change_required');
  end if;
  raise insufficient_privilege using message='Portal access denied';
 end if;
 if op='me' then return jsonb_build_object('id',m.id,'name',m.name,'department',m.department,'role',m.role,'division',m.division,'designation',m.designation,'referralCode',m.referral_code,'resetRequired',m.reset_state='change_required','today',today); end if;
 if op='snapshot' then
  if m.reset_state='change_required' then return jsonb_build_object('me',public.iris_staff_dispatch(uid,sid,'me','{}'),'tasks','[]'::jsonb,'members','[]'::jsonb,'logs','[]'::jsonb,'attendance','[]'::jsonb); end if;
  if m.division='ca' then return jsonb_build_object('me',public.iris_staff_dispatch(uid,sid,'me','{}'),'tasks',public.iris_staff_dispatch(uid,sid,'tasks','{}'),'members','[]'::jsonb,'logs','[]'::jsonb,'attendance','[]'::jsonb); end if;
  return jsonb_build_object('me',public.iris_staff_dispatch(uid,sid,'me','{}'),'tasks',public.iris_staff_dispatch(uid,sid,'tasks','{}'),'members',public.iris_staff_dispatch(uid,sid,'members','{}'),'logs',public.iris_staff_dispatch(uid,sid,'logs','{}'),'attendance',public.iris_staff_dispatch(uid,sid,'attendance','{}'));
 end if;
 select coalesce(array_agg(id),array[]::uuid[]) into ids from iris_private.staff_members
 where division in ('secretariat','advisory','usg','ca') and (m.role='owner' or (m.role='head' and division='usg' and department=m.department) or id=m.id
 or (op in ('tasks','task_create','task_update') and m.role='head' and lower(m.department) in ('ca affairs','campus ambassador affairs') and division='ca'));

 if op='members' then
  select coalesce(jsonb_agg(x order by x.department,x.name),'[]'::jsonb) into result from
  (select id,name,department,role,division,designation,enabled,referral_code as "referralCode", reset_state as "credentialStatus"
   from iris_private.staff_members where m.role='owner' or (m.division='usg' and division='usg' and department=m.department) or (m.role='head' and lower(m.department) in ('ca affairs','campus ambassador affairs') and division='ca') or id=m.id) x;
 elsif op='tasks' then
  select coalesce(jsonb_agg(x order by x.updated_at desc),'[]'::jsonb) into result from
  (select t.*,s.name as assignee_name from iris_private.staff_tasks t join iris_private.staff_members s on s.id=t.assignee
  where t.assignee=any(ids) and (p->>'assignee' is null or t.assignee=(p->>'assignee')::uuid)
  and (p->>'priority' is null or t.priority=p->>'priority') and (p->>'status' is null or t.status=p->>'status')
  order by t.updated_at desc limit 501) x;
 elsif op='task_create' then
  if m.role not in ('owner','head') then raise exception 'Denied' using errcode='42501'; end if;
  target_id:=(p->>'assignee')::uuid;
  if not target_id=any(ids) or not exists(select 1 from iris_private.staff_members where id=target_id and enabled) then raise exception 'Invalid assignee' using errcode='42501'; end if;
  insert into iris_private.staff_tasks(title,assignee,assigned_by,priority,due_date,notes)
  values(btrim(p->>'title'),target_id,uid,p->>'priority',(p->>'dueDate')::date,coalesce(p->>'notes','')) returning * into task;
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'task created',task.id::text);
  return to_jsonb(task);
 elsif op='task_update' then
  select * into task from iris_private.staff_tasks where id=(p->>'id')::uuid for update;
  if task.id is null or not task.assignee=any(ids) then raise exception 'Denied' using errcode='42501'; end if;
  if task.version<>(p->>'version')::int then raise exception 'Task changed. Reload before saving.' using errcode='40001'; end if;
  if m.role='staff' and p ?| array['title','priority','assignee','dueDate'] then raise exception 'Denied' using errcode='42501'; end if;
  target_id:=coalesce((p->>'assignee')::uuid,task.assignee);
  if not target_id=any(ids) or not exists(select 1 from iris_private.staff_members where id=target_id and enabled) then raise exception 'Invalid assignee' using errcode='42501'; end if;
  update iris_private.staff_tasks set
   title=coalesce(btrim(p->>'title'),title),assignee=target_id,priority=coalesce(p->>'priority',priority),
   status=coalesce(p->>'status',status),notes=coalesce(p->>'notes',notes),
   due_date=case when p?'dueDate' then (p->>'dueDate')::date else due_date end,updated_at=now(),version=version+1
  where id=task.id returning * into task;
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'task updated',task.id::text);
  return to_jsonb(task);
 elsif op='log_save' then
  from_date:=(p->>'workDate')::date;
  if from_date not between today-6 and today then raise exception 'Date outside last seven IST dates'; end if;
  insert into iris_private.staff_logs(member,work_date,hours,note) values(uid,from_date,(p->>'hours')::numeric,coalesce(p->>'note',''))
  on conflict(member,work_date) do update set hours=excluded.hours,note=excluded.note,updated_at=now();
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'work log saved',from_date::text);
  return '{}'::jsonb;
 elsif op='attendance_save' then
  target_id:=(p->>'member')::uuid;from_date:=(p->>'workDate')::date;
  if m.role not in ('head','owner') or not target_id=any(ids) or exists(select 1 from iris_private.staff_members where id=target_id and division='ca') then raise exception 'Denied' using errcode='42501'; end if;
  if from_date not between today-6 and today then raise exception 'Date outside last seven IST dates'; end if;
  insert into iris_private.staff_attendance(member,work_date,state,marked_by) values(target_id,from_date,p->>'state',uid)
  on conflict(member,work_date) do update set state=excluded.state,marked_by=uid,updated_at=now();
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'attendance marked',target_id::text||' / '||from_date::text);
  return '{}'::jsonb;
 elsif op in ('logs','attendance','export') then
  from_date:=coalesce((p->>'from')::date,today-6);
  to_date:=coalesce((p->>'to')::date,today);
  if from_date>to_date or to_date>today or to_date-from_date>365 then raise exception 'Invalid date range'; end if;
  if op='logs' or (op='export' and p->>'table'='logs') then
   select coalesce(jsonb_agg(x order by x.work_date desc,x.name),'[]'::jsonb) into result from
   (select l.member,s.name,s.department,l.work_date,l.hours,l.note,l.updated_at from iris_private.staff_logs l join iris_private.staff_members s on s.id=l.member where l.member=any(ids) and l.work_date between from_date and to_date order by l.work_date desc limit 5001)x;
  elsif op='attendance' or (op='export' and p->>'table'='attendance') then
   select coalesce(jsonb_agg(x order by x.work_date desc,x.name),'[]'::jsonb) into result from
   (select a.member,s.name,s.department,a.work_date,a.state,a.updated_at from iris_private.staff_attendance a join iris_private.staff_members s on s.id=a.member where a.member=any(ids) and a.work_date between from_date and to_date order by a.work_date desc limit 5001)x;
  elsif p->>'table'='tasks' then
   select coalesce(jsonb_agg(x order by x.updated_at desc),'[]'::jsonb) into result from
   (select t.id,t.title,s.name as assignee_name,s.department,t.priority,t.status,t.due_date,t.notes,t.created_at,t.updated_at from iris_private.staff_tasks t join iris_private.staff_members s on s.id=t.assignee where t.assignee=any(ids) order by t.updated_at desc limit 5001)x;
  else raise exception 'Unknown export'; end if;
  if op='export' then insert into iris_private.staff_audit(actor,action,subject) values(uid,'export',p->>'table'); end if;
 elsif op='invite_prepare' then
  if m.role<>'owner' then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
  if (select count(*) from iris_private.staff_audit where actor=uid and action='invite requested' and at>now()-interval '1 hour')>=10 then raise exception 'Invitation limit reached'; end if;
  if exists(select 1 from iris_private.staff_members sm join auth.users u on u.id=sm.id where lower(u.email)=lower(p->>'email')) or exists(select 1 from iris_private.admins where lower(email)=lower(p->>'email')) then raise exception 'Account already assigned'; end if;
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'invite requested',lower(p->>'email'));
  return '{}'::jsonb;
 elsif op='member_add' then
  if m.role<>'owner' then raise insufficient_privilege; end if;
  select u.id into target_id from auth.users u where lower(u.email)=lower(p->>'email') and (u.email_confirmed_at is not null or (p->>'invitedId'=u.id::text and u.invited_at is not null));
  if target_id is null then raise exception 'Confirmed Auth account required'; end if;
  if exists(select 1 from iris_private.admins a join auth.users u on lower(a.email)=lower(u.email) where u.id=target_id) then raise exception 'Already reserved for Secretariat'; end if;
  if p->>'division' not in ('secretariat','advisory','usg','eb','ca') then raise exception 'Invalid division'; end if;
  insert into iris_private.staff_members(id,name,department,role,division,designation,referral_code)
  values(target_id,btrim(p->>'name'),btrim(p->>'department'),case when p->>'division'='usg' then 'head' else 'staff' end,p->>'division',p->>'designation',
  case when p->>'division'='ca' then 'IRIS-CA-'||to_char(nextval('iris_private.ca_referral_seq'::regclass),'FM000000') else null end);
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'member added',target_id::text);
  return '{}'::jsonb;
 elsif op='member_toggle' then
  if m.role<>'owner' then raise exception 'Denied' using errcode='42501'; end if;
  target_id:=(p->>'id')::uuid;
  update iris_private.staff_members set enabled=(p->>'enabled')::boolean, session_after=clock_timestamp() where id=target_id and role<>'owner';
  if not found then raise exception 'Denied' using errcode='42501'; end if;
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'member access changed',target_id::text);
  return '{}'::jsonb;
 elsif op='reset_begin' then
  target_id:=(p->>'id')::uuid;
  select * into target from iris_private.staff_members where id=target_id for update;
  if m.role not in ('owner','head') or target_id=uid or target.id is null or not target.enabled
    or target.role='owner' or (m.role='head' and (target.division<>'usg' or target.department<>m.department or target.role<>'staff'))
    or exists(select 1 from iris_private.admins a join auth.users u on lower(a.email)=lower(u.email) where u.id=target_id) then
    raise exception 'Denied' using errcode='42501'; end if;
  if target.reset_state='resetting' and target.reset_started>now()-interval '2 minutes' then raise exception 'Reset already in progress'; end if;
  ticket:=gen_random_uuid();
  update iris_private.staff_members set reset_state='resetting',reset_ticket=ticket,reset_started=now(),session_after=clock_timestamp(),temp_digest=null where id=target_id;
  insert into iris_private.staff_audit(actor,action,subject) values(uid,'credential reset initiated',target_id::text);
  return jsonb_build_object('id',target_id,'ticket',ticket);
 elsif op='password_begin' then
  if m.reset_state<>'change_required' then raise exception 'No reset required'; end if;
  if m.temp_digest=p->>'digest' then raise exception 'Choose a different password'; end if;
  ticket:=gen_random_uuid();
  update iris_private.staff_members set reset_state='resetting',reset_ticket=ticket,reset_started=now(),session_after=clock_timestamp() where id=uid;
  return jsonb_build_object('id',uid,'ticket',ticket);
 else raise exception 'Unknown operation';
 end if;
 return result;
end$$;
revoke all on function public.iris_staff_dispatch(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.iris_staff_dispatch(uuid,uuid,text,jsonb) to service_role;



-- Realtime transports only each person's own change counter, never workspace records.
create table public.iris_workspace_changes (
 member_id uuid primary key references iris_private.staff_members(id) on delete cascade,
 revision bigint not null default 1
);
alter table public.iris_workspace_changes enable row level security;
revoke all on public.iris_workspace_changes from public,anon,authenticated;
grant select on public.iris_workspace_changes to authenticated;
create policy iris_own_workspace_change on public.iris_workspace_changes for select to authenticated
using (member_id=auth.uid() and public.iris_portal_access('staff'));
alter publication supabase_realtime add table public.iris_workspace_changes;
create or replace function iris_private.notify_workspace() returns trigger
language plpgsql security definer set search_path='' as $$
declare affected uuid[]; person uuid; ident uuid;
begin
 if tg_table_name='staff_tasks' then
  affected:=array[case when tg_op<>'INSERT' then old.assignee end,case when tg_op<>'DELETE' then new.assignee end];
 elsif tg_table_name='staff_members' then
  affected:=array[case when tg_op<>'INSERT' then old.id end,case when tg_op<>'DELETE' then new.id end];
 else
  affected:=array[case when tg_op<>'INSERT' then old.member end,case when tg_op<>'DELETE' then new.member end];
 end if;
 for person in
  select distinct m.id from iris_private.staff_members m
  where (m.enabled or m.id=any(affected)) and m.division<>'eb' and (
    m.id=any(affected) or m.role='owner'
    or (m.role='head' and exists(select 1 from iris_private.staff_members a where a.id=any(affected) and ((a.division='usg' and a.department=m.department) or (tg_table_name='staff_tasks' and a.division='ca' and lower(m.department) in ('ca affairs','campus ambassador affairs')))))
  )
 loop
  insert into public.iris_workspace_changes(member_id,revision) values(person,1)
  on conflict(member_id) do update set revision=public.iris_workspace_changes.revision+1;
 end loop;
 return null;
exception when others then
 -- A temporary Realtime failure must not roll back an otherwise valid task change.
 raise warning 'IRIS workspace invalidation not sent'; return null;
end $$;
revoke all on function iris_private.notify_workspace() from public,anon,authenticated;
create trigger iris_tasks_live after insert or update or delete on iris_private.staff_tasks for each row execute function iris_private.notify_workspace();
create trigger iris_logs_live after insert or update or delete on iris_private.staff_logs for each row execute function iris_private.notify_workspace();
create trigger iris_attendance_live after insert or update or delete on iris_private.staff_attendance for each row execute function iris_private.notify_workspace();
create trigger iris_members_live after insert or update or delete on iris_private.staff_members for each row execute function iris_private.notify_workspace();
commit;
