import { need } from '../api/roles.mjs'
export function storage(env, bucket) {
  const rpc = async (name, args = {}) => {
    const res = await fetch(env.SUPABASE_URL + '/rest/v1/rpc/iris_v4_' + name, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.SUPABASE_SECRET_KEY,
      },
      body: JSON.stringify(args),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    need(res.ok, 'Database unavailable.', 503)
    return res.json()
  }
  return {
    telemetry: (identity,event) => rpc('telemetry', {
      subject_id: identity.subject, requested_event:event,
    }),
    programme: () => rpc('programme'),
    lifecycle: (op,k=null) => rpc('media_lifecycle',{op,k}),
    verify: (category,reference) => rpc('verify',{category,reference}),
    website: section => rpc('website', {section}),
    revision: () => rpc('revision'),
    load: (identity, event) => rpc('scope', {
      subject_id: identity.subject, verified_email: identity.email,
      requested_event: event || null,
    }),
    register: async (expected, changes) =>
      need(await rpc('register', { expected, changes }), 'Refresh and review registration.', 409),
    save: async (expected, changes) =>
      need(
        await rpc('commit', { expected, changes }),
        'Refresh and review this change.',
        409,
      ),
    get: async (key) => (await bucket.get(key))?.body,
    put: async (key, file) => bucket.put(key, await file.arrayBuffer()),
  }
}

export function privateObjects(bucket) {
  return {
    get: key => bucket.get('portal/' + key),
    put: (key, body) => bucket.put('portal/' + key, body),
  }
}
