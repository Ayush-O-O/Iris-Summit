-- Apply after portal.sql in isolated staging. Retain old RPC for rollback.
begin;
create or replace function public.iris_v4_revision() returns bigint
language sql stable security invoker set search_path='' as $$
 select rev from iris_portal.version
$$;
create or replace function public.iris_v4_scope(subject_id text, verified_email text, requested_event text)
returns jsonb language sql stable security invoker set search_path='' as $$
with actor as (
 select id from iris_portal.entries where kind='User'
 and (body->>'identity'=subject_id or body->>'email'=verified_email)
 order by (body->>'identity'=subject_id) desc nulls last limit 1
), eligible as (
 select e.id,e.seq,exists(
  select 1 from iris_portal.entries m where m.kind='Member' and m.event_id=e.id
  and m.body->>'user'=(select id from actor) and m.body->>'status'='Active'
 ) as mine,e.body->>'status' as phase
 from iris_portal.entries e where e.kind='Event'
), chosen as (
 select id from eligible where (mine or phase not in ('Draft','Archived'))
 and (requested_event is null or id=requested_event)
 order by mine desc,seq limit 1
), scoped as (
 select seq,body from iris_portal.entries
 where event_id=(select id from chosen)
 or kind in ('Event','Member','User','Quota')
 or (kind='Invitation' and body->>'email'=verified_email and body->>'status'='Pending')
 or (kind='Transfer' and body->>'to'=(select id from chosen))
)
select jsonb_build_object('rev',rev,'rows',coalesce((select jsonb_agg(body order by seq) from scoped),'[]'::jsonb))
from iris_portal.version
$$;
revoke all on function public.iris_v4_scope(text,text,text),public.iris_v4_revision() from public,anon,authenticated;
grant execute on function public.iris_v4_scope(text,text,text),public.iris_v4_revision() to service_role;
commit;

-- Only insert-only registrations may share a starting revision. Any other
-- commit advances rev beyond signup_tip and closes the batch.
begin;
alter table iris_portal.version add column if not exists signup_base bigint;
alter table iris_portal.version add column if not exists signup_tip bigint;
create or replace function public.iris_v4_register(expected bigint,changes jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v iris_portal.version%rowtype; r jsonb;
begin
 select * into strict v from iris_portal.version for update;
 if expected is null or expected>v.rev or (expected<>v.rev and
   (v.signup_tip is distinct from v.rev or v.signup_base is null or expected<v.signup_base))
 then return false; end if;
 if jsonb_array_length(changes)<>3 or
    (select count(*) from jsonb_array_elements(changes) t where t->>'kind'='Registration')<>1 or
    exists(select from jsonb_array_elements(changes) t where t->>'kind' not in ('Registration','Audit','Notice'))
 then return false; end if;
 select t into r from jsonb_array_elements(changes) t where t->>'kind'='Registration';
 if r->>'user' is distinct from r->>'actor' or r->>'user' is null or r->>'e' is null
 or exists(select from iris_portal.entries where kind='Registration' and event_id=r->>'e' and body->>'user'=r->>'user')
 then return false; end if;
 insert into iris_portal.entries(id,body) select item->>'id',item from jsonb_array_elements(changes) item;
 update iris_portal.version set signup_base=case when signup_tip=rev then signup_base else rev end,
 signup_tip=rev+1,rev=rev+1
 where singleton is true and rev=v.rev;
 if not found then raise exception 'Registration revision missing'; end if;
 return true;
exception when unique_violation then return false;
end $$;
revoke all on function public.iris_v4_register(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.iris_v4_register(bigint,jsonb) to service_role;
commit;
