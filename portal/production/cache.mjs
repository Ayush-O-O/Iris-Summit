import {json} from '../api/service.mjs'
import {createHash} from 'node:crypto'
export async function cachedView(req, identity, store, redis, epoch, run) {
  if (!redis) return run()
  const revision = await store.revision()
  const key = 'iris:view:' + createHash('sha256').update(JSON.stringify([
    epoch, identity.subject, identity.email, req.url, revision
  ])).digest('hex')
  try {
    const hit = await redis.get(key)
    if (hit && hit.revision === revision) return json(hit)
  } catch { return run() }
  const response = await run()
  if (response.ok) {
    const value = await response.clone().json()
    if (value.revision === revision) {
      try { await redis.set(key, value, {ex: 10}) }
      catch { console.warn('iris_cache_write_failed') }
    }
  }
  return response
}
