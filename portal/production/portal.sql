create schema iris_portal;
revoke all on schema iris_portal from public,anon,authenticated;
create table iris_portal.entries (
 id text primary key,
 body jsonb not null,
 seq bigint generated always as identity unique,
 kind text generated always as (body->>'kind') stored,
 event_id text generated always as (body->>'e') stored,
 constraint portal_valid check (body ? 'kind' and body ? 'id' and id=body->>'id')
);
create index portal_scope on iris_portal.entries(event_id,kind);
create unique index portal_identity on iris_portal.entries((body->>'identity')) where kind='User';
create unique index portal_email on iris_portal.entries(lower(body->>'email')) where kind='User' and body->>'status'='Active';
create unique index portal_member on iris_portal.entries(event_id,(body->>'user')) where kind='Member';
create unique index portal_tx on iris_portal.entries(upper(body->>'tx')) where body->>'status'<>'Rejected' and body->>'tx'<>'';
create table iris_portal.version (singleton boolean primary key default true check(singleton),rev bigint not null);
insert into iris_portal.version(rev) values (0);
alter table iris_portal.entries enable row level security;
alter table iris_portal.version enable row level security;
revoke all on all tables in schema iris_portal from public,anon,authenticated;
grant usage on schema iris_portal to service_role;
grant select,insert,update on all tables in schema iris_portal to service_role;
grant usage on all sequences in schema iris_portal to service_role;
create function public.iris_v4_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('rev',v.rev,'rows',coalesce((select jsonb_agg(body order by seq) from iris_portal.entries),'[]'::jsonb)) from iris_portal.version v
$$;
create function public.iris_v4_commit(expected bigint, changes jsonb) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update iris_portal.version set rev=rev+1 where rev=expected;
 if not found then return false; end if;
 insert into iris_portal.entries(id,body) select item->>'id',item from jsonb_array_elements(changes) item
 on conflict(id) do update set body=excluded.body;
 return true;
end
$$;
revoke all on function public.iris_v4_snapshot(), public.iris_v4_commit(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.iris_v4_snapshot(), public.iris_v4_commit(bigint,jsonb) to service_role;
