create or replace function public.iris_v4_counts() returns table(committee text,filled integer)
language sql stable security invoker set search_path='' as $$
 select c.body->>'name', count(r.id)::integer
 from iris_portal.entries c
 join iris_portal.entries e on e.id=c.event_id and e.kind='Event' and e.body->>'status' not in ('Draft','Archived')
 left join iris_portal.entries r on r.event_id=c.event_id and r.kind='Registration' and r.body->>'status'='Approved' and r.body->>'committee'=c.id
 where c.kind='Committee' and c.event_id='prism' and c.body->>'seats'='30'
 group by c.id
$$;
revoke all on function public.iris_v4_counts() from public,anon,authenticated;
grant execute on function public.iris_v4_counts() to service_role;
