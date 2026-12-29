import { cookies } from 'next/headers'
import { createServerAuth } from '@aws-amplifygen3/auth-js/server'
import { AwsClient } from 'aws4fetch'
import { limit, validOrigin } from '../lib/security'
import { storage } from './production/storage.mjs'
import { handle, failure, json } from './api/service.mjs'
import { need } from './api/roles.mjs'

function privateBucket(env) {
  async function request(key, method, body) {
    need(
      env.R2_ACCOUNT_ID &&
        env.R2_PRIVATE_BUCKET &&
        env.R2_ACCESS_KEY_ID &&
        env.R2_SECRET_ACCESS_KEY,
      'Private storage is not configured.',
      503,
    )
    const client = new AwsClient({
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      service: 's3',
      region: 'auto',
    })
    const res = await client.fetch(
      'https://' +
        env.R2_ACCOUNT_ID +
        '.r2.cloudflarestorage.com/' +
        env.R2_PRIVATE_BUCKET +
        '/portal/' +
        encodeURIComponent(key),
      { method, body },
    )
    need(res.ok, 'Object storage request failed.', 503)
    return res
  }
  return {
    get: (key) => request(key, 'GET'),
    put: async (key, stream) =>
      request(key, 'PUT', await new Response(stream).arrayBuffer()),
    delete: (key) => request(key, 'DELETE'),
  }
}
export async function portal(req) {
  const env = process.env
  try {
    if (
      !env.AMPLIFY_BACKEND_URL ||
      !env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ||
      !env.SUPABASE_SECRET_KEY ||
      !env.SUPABASE_URL
    )
      return json(
        { error: 'The IRIS portal is awaiting backend configuration.' },
        503,
      )
    if (req.method === 'POST') need(validOrigin(req))
    const auth = createServerAuth({
      baseUrl: env.AMPLIFY_BACKEND_URL + '/auth',
      publishableKey: env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
      cookies: await cookies(),
    })
    const { data, error } = await auth.getUser()
    need(!error && data?.user?.id, 'Please sign in.', 401)
    const u = data.user
    need(u.emailVerified && u.email, 'Verify your email to continue.', 403)
    if (req.method === 'POST') await limit('portal-write', u.id, 50, 60)
    const identity = {
      subject: u.id,
      email: u.email.toLowerCase(),
      name: u.name,
    }
    if (new URL(req.url).pathname === '/api/capacity') {
      await limit('capacity-read', u.id, 10, 60)
      const {capacityHandler} = await import('../frontend/secretariat/capacity.server.mjs')
      return await capacityHandler(async () => {
        const {rows} = await storage(env).load()
        const user = rows.find(r => r.kind === 'User' && r.identity === u.id && r.status === 'Active')
        return !!user && rows.some(r => r.kind === 'Member' && r.user === user.id &&
          r.status === 'Active' && r.roles.some(role => ['Founder','Technical & Digital Operations'].includes(role)))
      })(req)
    }
    return await handle(
      req,
      storage(env, privateBucket(env)),
      identity,
      identity.email === env.IRIS_OWNER?.trim().toLowerCase(),
      false, env.APP_ORIGIN,
    )
  } catch (e) {
    return failure(e)
  }
}
