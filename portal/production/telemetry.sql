-- Service-only. Recheck active event membership even on a previously opened dashboard.
create function public.iris_v4_telemetry(subject_id text, requested_event text)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if not exists (
   select 1 from iris_portal.entries u
   join iris_portal.entries m on m.body->>'user'=u.id and m.kind='Member'
   join iris_portal.entries e on e.kind='Event' and e.id=m.event_id
   where u.kind='User' and u.body->>'identity'=subject_id and u.body->>'status'='Active'
     and m.event_id=requested_event and m.body->>'status'='Active'
     and m.body->'roles' @> '["Technical & Digital Operations"]'::jsonb
 ) then return null; end if;
 with scoped as (
   select kind,body,seq from iris_portal.entries where event_id=requested_event
 ), people as (
   select u.body,u.seq from iris_portal.entries u join scoped m on m.kind='Member'
   and m.body->>'user'=u.id where u.kind='User' and u.body->>'status'='Active'
   and m.body->>'status'='Active'
 ), refs as (
   select body->'file' f,seq from scoped union all
   select body->'artwork',seq from scoped union all
   select body->'file',seq from people
 ), files as (
   select f->>'key' k,max(seq) seq,max(case when jsonb_typeof(f->'size')='number' then (f->>'size')::bigint end) bytes
   from refs where f->>'key' is not null group by f->>'key'
 )
 select jsonb_build_object(
   'dbBytes',pg_database_size(current_database()),
   'rows',(select count(*) from scoped),
   'linked',(select count(*) from people where body->>'identity' is not null),
   'members',(select count(*) from people),
   'pending',(select count(*) from scoped where kind='Invitation' and body->>'status'='Pending'),
   'tickets',(select count(*) from scoped where kind='Ticket' and body->>'status'='Open'),
   'papers',(select count(*) from scoped where kind='Paper' and body->>'status'='Submitted'),
   'proofs',(select count(*) from scoped where kind='Registration' and body#>>'{file,key}' is not null),
   'privateCount',(select count(*) from files),
   'privateBytes',(select coalesce(sum(bytes),0) from files),
   'privateSample',(select k from files order by seq desc limit 1),
   'assets',(select count(*) from scoped where kind='PublicAsset'),
   'assetSample',(select body->>'objectKey' from scoped where kind='PublicAsset' order by seq desc limit 1),
   'signals',(select count(*) from realtime.messages where inserted_at>=now()-interval '24 hours'
     and private and event='refresh' and topic='iris:event:'||requested_event),
   'actions',(select count(*) from scoped where kind='Audit' and (body->>'at')::numeric >= extract(epoch from now()-interval '24 hours')*1000),
   'backupNote',(select body->>'status' from scoped where kind='Record' and body->>'role'='Technical & Digital Operations' and body->>'category'='Backup' order by seq desc limit 1)
 ) into result;
 return result;
end $$;
revoke all on function public.iris_v4_telemetry(text,text) from public,anon,authenticated;
grant execute on function public.iris_v4_telemetry(text,text) to service_role;
