-- Retain issuance facts separately from the event and account lifecycle.
create table iris_portal.credentials(
 source_id text primary key, reference text not null unique, facts jsonb not null, revoked boolean not null default false
);
revoke all on iris_portal.credentials from public,anon,authenticated;
create function iris_portal.register_document(d jsonb) returns void
language sql security definer set search_path='' as $$
 insert into iris_portal.credentials(source_id,reference,facts,revoked)
 select d->>'id','IRIS-CERT-'||upper(left(replace(d->>'id','-',''),12)),
 jsonb_build_object('name',d->>'recipient','event',coalesce(d->>'edition',
 (select body->>'name' from iris_portal.entries where id=d->>'e' and kind='Event')),
 'issued',d->'at','office',d->>'role','title',d->>'type'),
 coalesce(d->>'status'='Revoked',false) or d->>'revokedAt' is not null
 on conflict(source_id) do update set revoked=iris_portal.credentials.revoked or excluded.revoked
$$;
create function iris_portal.capture_document() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.body->>'kind'='Document' then perform iris_portal.register_document(new.body); end if;
 return new;
end $$;
create trigger capture_document after insert or update on iris_portal.entries
for each row execute function iris_portal.capture_document();
select iris_portal.register_document(body) from iris_portal.entries where kind='Document';
create function public.iris_v4_verify(category text,reference text) returns jsonb
language sql stable security definer set search_path='' as $$
 select case category when 'document' then (
 select case when c.revoked then '{"status":"revoked"}'::jsonb
 else c.facts||jsonb_build_object('status','verified','code',c.reference) end
 from iris_portal.credentials c where c.reference=$2)
 when 'delegate' then (
 select case when m.body->>'status' is distinct from 'Active' or u.body->>'status' is distinct from 'Active'
 then '{"status":"revoked"}'::jsonb
 when exists(select from iris_portal.entries r where r.kind='Registration' and r.event_id=m.event_id and r.body->>'user'=u.id and r.body->>'status'='Approved')
 then jsonb_build_object('code',$2,'title','Delegate ID','name',u.body->>'name','event',e.body->>'name',
 'status',case when e.body->>'status' in ('Event finished','Archived') then 'past' else 'verified' end) end
 from iris_portal.entries m join iris_portal.entries e on e.id=m.event_id and e.kind='Event'
 join iris_portal.entries u on u.id=m.body->>'user' and u.kind='User'
 where m.kind='Member' and m.body->'roles' ? 'Delegate'
 and $2='IRIS-'||upper(coalesce(nullif(e.body->>'slug',''),'EVENT'))||'-DEL-'||upper(left(replace(m.id,'-',''),12)))
 end
$$;
revoke all on function public.iris_v4_verify(text,text) from public,anon,authenticated;
grant execute on function public.iris_v4_verify(text,text) to service_role;
