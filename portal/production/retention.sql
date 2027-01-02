-- Only generated image keys from managed upload paths enter this ledger.
create table iris_portal.media_lifecycle(
 object_key text primary key check (object_key ~ '^[a-f0-9-]{36}(\.(jpg|jpeg|png|webp))?$'),
 state text not null check(state in ('unused','linked','recovery','purging','deleted')),
 due timestamptz, reason text, touched timestamptz default now()
);
revoke all on iris_portal.media_lifecycle from public,anon,authenticated;

create function iris_portal.media_linked(k text) returns boolean language sql stable set search_path='' as $$
 select exists(select from iris_portal.entries where kind<>'PublicAsset' and strpos(body::text,k)>0)
$$;
-- The directory entry is inventory. Never infer use from age or download counts.
insert into iris_portal.media_lifecycle(object_key,state,due)
 select body->>'objectKey','linked',null from iris_portal.entries
 where kind='PublicAsset' and body->>'objectKey' ~ '^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$'
 and iris_portal.media_linked(body->>'objectKey')
 on conflict do nothing;

create function iris_portal.media_change() returns trigger language plpgsql security definer set search_path='' as $$
declare oldkey text; item record;
begin
 if new.body->>'kind'='PublicAsset' then
   oldkey:=new.body->>'objectKey';
   if tg_op='UPDATE' and oldkey ~ '^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$' then
     if new.body->>'status'='Revoked' and old.body->>'status' is distinct from 'Revoked' then
       if iris_portal.media_linked(oldkey) then raise exception 'Image still in use'; end if;
       insert into iris_portal.media_lifecycle(object_key,state,due,reason)
       values(oldkey,'recovery',now()+interval '7 days','revoked')
       on conflict(object_key) do update set state='recovery',due=excluded.due,reason='revoked',touched=now()
       where iris_portal.media_lifecycle.state in ('unused','linked');
     elsif new.body->>'restoreAt' is distinct from old.body->>'restoreAt' then
       update iris_portal.media_lifecycle set state='unused',due=now()+interval '30 days',reason='restored',touched=now()
       where object_key=oldkey and state='recovery' and due>now();
       if not found then raise exception 'No recoverable image'; end if;
     end if;
   end if;
   return new;
 end if;
 if tg_op='UPDATE' and old.body->>'kind' in ('User','Promotion') and old.body#>>'{file,type}' like 'image/%' then
   oldkey:=old.body#>>'{file,key}';
   if oldkey ~ '^[a-f0-9-]{36}$' then
     insert into iris_portal.media_lifecycle(object_key,state) values(oldkey,'linked') on conflict do nothing;
   end if;
 end if;
 for item in select * from iris_portal.media_lifecycle
 where strpos(new.body::text,object_key)>0 or (tg_op='UPDATE' and strpos(old.body::text,object_key)>0)
 order by object_key for update loop
   if strpos(new.body::text,item.object_key)>0 then
     if item.state in ('purging','deleted') or item.reason='revoked' or (item.state='recovery' and item.due<=now()) then raise exception 'This image has expired. Upload a new copy.'; end if;
     update iris_portal.media_lifecycle set state='linked',due=null,reason=null,touched=now() where object_key=item.object_key;
   elsif item.state='linked' and not iris_portal.media_linked(item.object_key) then
     update iris_portal.media_lifecycle set state='recovery',due=now()+interval '7 days',reason='replaced',touched=now() where object_key=item.object_key;
   end if;
 end loop;
 return new;
end $$;
create trigger media_change after insert or update on iris_portal.entries for each row execute function iris_portal.media_change();

create function public.iris_v4_media_lifecycle(op text,k text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item record; result jsonb:='[]';
begin
 if op='track' then
   insert into iris_portal.media_lifecycle(object_key,state,due,reason)
   values(k,'unused',now()+interval '30 days','unused');
 elsif op='visible' then
   return to_jsonb(not exists(select from iris_portal.media_lifecycle where object_key=k and state in ('recovery','purging','deleted')));
 elsif op='restore' then
   update iris_portal.media_lifecycle set state='unused',due=now()+interval '30 days',touched=now(),reason='restored'
    where object_key=k and state='recovery' and due>now();
   return to_jsonb(found);
 elsif op='complete' then
   update iris_portal.media_lifecycle set state='deleted',due=null,touched=now() where object_key=k and state='purging';
 elsif op='sweep' then
   for item in select * from iris_portal.media_lifecycle where due<=now() order by due limit 10 for update skip locked loop
     if iris_portal.media_linked(item.object_key) then
       update iris_portal.media_lifecycle set state='linked',due=null,touched=now() where object_key=item.object_key;
     elsif item.state='unused' then
       update iris_portal.media_lifecycle set state='recovery',due=now()+interval '7 days',touched=now() where object_key=item.object_key;
     elsif item.state in ('recovery','purging') then
       update iris_portal.media_lifecycle set state='purging',due=now()+interval '1 hour',touched=now() where object_key=item.object_key;
       result:=result||jsonb_build_array(item.object_key);
     end if;
   end loop;
   return result;
 else raise exception 'Invalid media operation';
 end if;
 return 'true';
end $$;
revoke all on function public.iris_v4_media_lifecycle(text,text) from public,anon,authenticated;
grant execute on function public.iris_v4_media_lifecycle(text,text) to service_role;
