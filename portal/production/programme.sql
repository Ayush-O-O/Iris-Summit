-- Sequence numbers stay reserved when an edition is archived.
create or replace function public.iris_v4_programme()
returns jsonb language sql stable security invoker set search_path='' as $$
with editions as (
 select id,body,row_number() over(order by (id='prism') desc,seq) as n,
 body->>'status' as stage, (now() at time zone 'Asia/Kolkata')::date::text as today
 from iris_portal.entries where kind='Event'
), visible as (
 select n,jsonb_build_object('number',case when n<10 then '0'||n else n::text end,
 'stage',stage,'sealed',stage='Draft') ||
 case when stage='Draft' then jsonb_build_object('hero',body->>'sealTitle','summary',body->>'sealText',
 'fields',body->>'sealFields','label',body->>'sealLabel')
 else jsonb_build_object('id',id,'name',body->>'name','format',body->>'venue',
 'summary',body->>'description','hero',body->>'pageTitle','intro',body->>'pageIntro',
 'fields',body->>'pageFields','label',body->>'cardTitle','card',body->>'cardText',
 'start',body->>'start','end',body->>'end','time',body->>'startTime','fee',body->'fee',
 'opens',body->>'opens','closes',body->>'closes','registration',body->>'registrationText',
 'heading',body->>'committeeHeading','faq',body->>'faq','poster',body->>'poster',
 'open',coalesce(stage='Registrations open' and body->'registrationPublished'='true'::jsonb
 and coalesce(nullif(body->>'opens',''),today)<=today and coalesce(nullif(body->>'closes',''),today)>=today
 and ((body->>'fee')::bigint=0 or ((body->>'fee')::bigint>0 and exists(
 select from iris_portal.entries p where p.kind='PaymentSetup' and p.event_id=e.id
 and p.body->'enabled'='true'::jsonb and p.body->>'upi'<>'' and p.body->>'payee'<>'' and p.body->'file'->>'key'<>''))),false),
 'committees',coalesce((select jsonb_agg(jsonb_build_object(
 'code',c.body->>'name','agenda',c.body->>'agenda','seats',c.body->'seats',
 'title',c.body->>'fullName','room',c.body->>'briefing','prep',c.body->>'prep',
 'board',(select jsonb_object_agg(b.body->>'position',u.body->>'name')
 from iris_portal.entries b join iris_portal.entries u on u.id=b.body->>'user' and u.kind='User' and u.body->>'status'='Active'
 where b.event_id=e.id and b.kind='Board' and b.body->>'committee'=c.id and b.body->>'position' in ('Chair','Co-Chair')
 and exists(select from iris_portal.entries m where m.kind='Member' and m.event_id=e.id and m.body->>'user'=u.id and m.body->>'status'='Active')),
 'filled',(select count(*) from iris_portal.entries r where r.event_id=e.id and r.kind='Registration'
 and r.body->>'status'='Approved' and r.body->>'committee'=c.id)) order by c.seq)
 from iris_portal.entries c where c.kind='Committee' and c.event_id=e.id),'[]'::jsonb))
 end as item from editions e where stage in ('Draft','Published','Registrations open','Registrations closed','Event active','Event finished')
)
select jsonb_build_object('upcoming',(select count(*)=1 and bool_and(id='prism') from editions),'events',coalesce((select jsonb_agg(item order by n) from visible),'[]'::jsonb),
 'directory',(select jsonb_build_object('title',body->>'directoryTitle','intro',body->>'directoryIntro','fields',body->>'directoryFields') from editions where id='prism'))
$$;
revoke all on function public.iris_v4_programme() from public,anon,authenticated;
grant execute on function public.iris_v4_programme() to service_role;
