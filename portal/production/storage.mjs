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
    load: () => rpc('snapshot'),
    save: async (expected, changes) =>
      need(
        await rpc('commit', { expected, changes }),
        'Refresh and review this change.',
        409,
      ),
    get: async (key) => (await bucket.get(key))?.body,
    put: (key, file) => bucket.put(key, file.stream()),
    remove: (key) => bucket.delete(key),
  }
}
