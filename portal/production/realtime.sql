-- Staging only. Require a verified token with Supabase Auth sub and role authenticated.
-- Disable public channel access in Supabase before enabling this feature.
begin;
create or replace function public.iris_can_listen() returns boolean
language sql stable security definer set search_path='' as $$
 select exists (
 select 1 from iris_portal.entries u
 join iris_portal.entries m on m.kind='Member' and m.body->>'user'=u.id
 where u.kind='User' and u.body->>'identity'=auth.jwt()->>'sub'
 and u.body->>'status'='Active' and m.body->>'status'='Active'
 and realtime.topic()='iris:event:'||m.event_id)
$$;
revoke all on function public.iris_can_listen() from public,anon;
grant execute on function public.iris_can_listen() to authenticated;
create policy iris_receive on realtime.messages for select to authenticated
 using (extension='broadcast' and (select public.iris_can_listen()));
create policy iris_boundary on realtime.messages as restrictive for select to authenticated
 using (realtime.topic() not like 'iris:%' or (extension='broadcast' and (select public.iris_can_listen())));
create policy iris_no_send on realtime.messages as restrictive for insert to authenticated,anon
 with check (realtime.topic() not like 'iris:%');
create policy iris_no_anon on realtime.messages as restrictive for select to anon
 using (realtime.topic() not like 'iris:%');
create function iris_portal.notify_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='Audit' and new.event_id is not null then
  begin
   perform realtime.send('{}'::jsonb,'refresh','iris:event:'||new.event_id,true);
  exception when others then
   -- The transaction must still commit if notification delivery fails.
   raise warning 'iris_realtime_notify_failed';
  end;
 end if;
 return new;
end
$$;
revoke all on function iris_portal.notify_event() from public,anon,authenticated;
create trigger iris_refresh after insert on iris_portal.entries for each row execute function iris_portal.notify_event();
commit;
