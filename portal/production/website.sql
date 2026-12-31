create or replace function public.iris_v4_website(section text)
returns jsonb language sql stable security invoker set search_path='' as $$
  select case when section='team' then
    (select coalesce(jsonb_agg(profile - 'hidden' order by n) filter(where profile->>'hidden' is distinct from 'true'),'[]'::jsonb)
     from jsonb_array_elements(body->'profiles') with ordinality as t(profile,n))
  else jsonb_build_object('poster',body->>'poster','goal',body->'goal',
    'raised',(select coalesce(sum((f.body->>'amount')::bigint),0) from iris_portal.entries f
      where f.event_id='prism' and f.kind='Fundraising' and f.body->>'status'='Approved'),
    'open',false) ||
    case when body->>'open'='true' and body->'file'->>'key' is not null and
      exists(select 1 from iris_portal.entries ev where ev.id='prism' and ev.body->>'status'<>'Archived')
    then jsonb_build_object('open',true,'upi',body->>'upi','payee',body->>'payee',
      'qrKey',body->'file'->>'key','qrType',body->'file'->>'type')
    else '{}'::jsonb end
  end from iris_portal.entries where event_id='prism'
    and kind=case section when 'team' then 'TeamDirectory' when 'campaign' then 'Campaign' end
  order by seq limit 1
$$;
revoke all on function public.iris_v4_website(text) from public,anon,authenticated;
grant execute on function public.iris_v4_website(text) to service_role;
