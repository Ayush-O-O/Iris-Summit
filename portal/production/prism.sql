create or replace function public.iris_v4_prism() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('status', body->>'status','opens',body->>'opens','closes',body->>'closes') from iris_portal.entries where id='prism' and kind='Event' and body->>'status' not in ('Draft','Archived')
$$;
revoke all on function public.iris_v4_prism() from public,anon,authenticated;
grant execute on function public.iris_v4_prism() to service_role;
