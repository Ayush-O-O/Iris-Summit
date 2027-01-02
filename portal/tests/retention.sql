begin;
do $$
declare k text:=gen_random_uuid()::text||'.webp'; a text:=gen_random_uuid()::text; b text:=gen_random_uuid()::text;
begin
 perform public.iris_v4_media_lifecycle('track',k);
 if not exists(select from iris_portal.media_lifecycle where object_key=k and due=now()+interval '30 days') then raise exception 'age'; end if;
 insert into iris_portal.entries(id,body) select i,jsonb_build_object('kind','RetentionTest','id',i,'poster',k) from unnest(array[a,b]) i;
 update iris_portal.entries set body=body-'poster' where id=a;
 if not public.iris_v4_media_lifecycle('visible',k)::boolean then raise exception 'shared'; end if;
 update iris_portal.entries set body=body-'poster' where id=b;
 if public.iris_v4_media_lifecycle('visible',k)::boolean then raise exception 'not hidden'; end if;
 if not public.iris_v4_media_lifecycle('restore',k)::boolean then raise exception 'restore'; end if;
 update iris_portal.media_lifecycle set due=now() where object_key=k;
 perform public.iris_v4_media_lifecycle('sweep');
 if not exists(select from iris_portal.media_lifecycle where object_key=k and state='recovery' and due=now()+interval '7 days') then raise exception 'recovery'; end if;
 update iris_portal.media_lifecycle set due=now() where object_key=k;
 if not (public.iris_v4_media_lifecycle('sweep') ? k) then raise exception 'sweep'; end if;
end $$;
select 'passed' as retention;
rollback;
