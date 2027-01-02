create or replace function public.iris_v4_import_portraits(paths jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if (select count(*) from jsonb_each_text(paths) where key ~ '^/team/photos/[a-z0-9-]+\.webp$' and value ~ '^/media/portrait-[a-f0-9]{64}\.webp$')<>15 then
   raise exception 'Invalid portrait batch';
 end if;
 perform 1 from iris_portal.version for update;
 update iris_portal.entries t set body=jsonb_set(t.body,'{profiles}',(
 select jsonb_agg(case when p->>'image' like '/team/photos/%' and paths ? (p->>'image')
 then jsonb_set(p,'{image}',paths->(p->>'image')) else p end order by n)
 from jsonb_array_elements(t.body->'profiles') with ordinality as x(p,n)))
 where kind='TeamDirectory' and event_id='prism'
 and exists(select from jsonb_array_elements(t.body->'profiles') p where paths ? (p->>'image'));
 if found then update iris_portal.version set rev=rev+1; end if;
 return true;
end
$$;
revoke all on function public.iris_v4_import_portraits(jsonb) from public,anon,authenticated;
grant execute on function public.iris_v4_import_portraits(jsonb) to service_role;
