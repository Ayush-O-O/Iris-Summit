import {json} from '../api/service.mjs'
import {day} from '../api/roles.mjs'
import {createHash} from 'node:crypto'
export async function cachedView(req, identity, store, redis, epoch, run) {
  if (!redis || !epoch || req.method !== 'GET' || new URL(req.url).pathname !== '/api/portal') return run()
  let revision
  try { revision = await store.revision() } catch { return run() }
  if (!Number.isSafeInteger(revision) || revision < 0) return run()
  // Event and paper eligibility can change at midnight IST without a database write.
  const today = day()
  const key = 'iris:view:' + createHash('sha256').update(JSON.stringify([
    epoch, today, identity.subject, identity.email, req.url, revision
  ])).digest('hex')
  try {
    const hit = await redis.get(key)
    if (hit && hit.revision === revision) {
      // A role change can commit while a remote cache read is in flight.
      if (await store.revision() === revision && today === day()) return json(hit)
    }
  } catch { return run() }
  const response = await run()
  if (response.ok) {
    const value = await response.clone().json()
    if (value.revision === revision && today === day() && JSON.stringify(value).length <= 64000) {
      try { await redis.set(key, value, {ex: 10}) }
      catch { console.warn('iris_cache_write_failed') }
    }
  }
  return response
}
