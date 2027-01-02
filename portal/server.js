import { activationIssuer } from './api/activation.mjs'
import { telemetry } from './production/telemetry.mjs'
import { live } from './production/live.mjs'
import { putMedia, mediaIssue } from './production/media.mjs'
import { b2Bucket } from './production/b2.mjs'
import { brevo } from './api/invitations.mjs'
import { cookies } from 'next/headers'
import {authClient,verifiedIdentity} from './auth.mjs'
import { AwsClient } from 'aws4fetch'
import { cachedView } from './production/cache.mjs'
import { limit, validOrigin, requireRedis } from '../lib/security'
import { storage, privateObjects } from './production/storage.mjs'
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
  }
}
export async function portal(req, context) {
  const start = Date.now()
  const response = await serve(req, context?.privateR2, context?.mediaEnv)
  console.info(JSON.stringify({event:'iris_portal', method:req.method,
    route:new URL(req.url).pathname, status:response.status, ms:Date.now()-start}))
  return response
}
async function serve(req, privateR2, mediaEnv = process.env) {
  const env = process.env
  try {
    if (
      !env.SUPABASE_PUBLISHABLE_KEY ||
      !env.SUPABASE_SECRET_KEY ||
      !env.SUPABASE_URL
    )
      return json(
        { error: 'The IRIS portal is awaiting backend configuration.' },
        503,
      )
    if (req.method === 'POST') need(validOrigin(req))
    const auth = authClient(env, await cookies())
    const identity = await verifiedIdentity(auth)
    if (new URL(req.url).pathname === '/api/live') {
      if (mediaEnv.IRIS_DISABLE_LIVE === '1') return new Response(null,{status:204})
      await limit('portal-live', identity.subject, 12, 60)
      return await live(req, mediaEnv, auth, identity)
    }
    if (req.method === 'POST') await limit('portal-write', identity.subject, 50, 60)
    const hasB2 = mediaEnv.B2_ENDPOINT || mediaEnv.B2_PRIVATE_BUCKET ||
      mediaEnv.B2_KEY_ID || mediaEnv.B2_APPLICATION_KEY
    const bucket = hasB2 ? b2Bucket(mediaEnv) :
      privateR2 ? privateObjects(privateR2) : privateBucket(env)
    const store = storage(env, bucket)
    if (new URL(req.url).pathname === '/api/telemetry') {
      need(req.method === 'GET' && req.headers.get('x-iris') === 'portal')
      await limit('tech-read',identity.subject,10,60)
      return await telemetry(req,mediaEnv,identity,store,requireRedis())
    }
    if(mediaEnv.ASSETS)store.roster=async()=>{
      const response=await mediaEnv.ASSETS.fetch(new Request(new URL('/team/roster.js',req.url)))
      need(response.ok,'Team directory unavailable.',503)
      return response.text()
    }
    store.mediaIssue = () => mediaIssue(mediaEnv)
    store.putMedia = (key,file) => putMedia(mediaEnv,key,file)
    store.mailer = brevo(env, limit)
    store.issueActivation = activationIssuer(env, limit)
    const run = () => handle(
      req,
      store,
      identity,
      identity.email === env.IRIS_OWNER?.toLowerCase(),
    )
    if (env.IRIS_CACHE_EPOCH && req.method === 'GET' && new URL(req.url).pathname === '/api/portal')
      return await cachedView(req, identity, store, requireRedis(), env.IRIS_CACHE_EPOCH, run)
    return await run()
  } catch (e) {
    return failure(e)
  }
}
