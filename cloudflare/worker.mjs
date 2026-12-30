import {media} from '../portal/production/media.mjs'
import {timingSafeEqual} from 'node:crypto'
import {withCookies} from './cookies.mjs'
import {portal} from '../portal/server.js'
import {POST as account} from '../app/api/account/route.js'
import {cachedSeats} from '../lib/seat-cache.ts'
import {requireRedis} from '../lib/security.ts'
import {publicCounts} from '../lib/supabase.ts'
import {json} from '../portal/api/service.mjs'
import events from '../frontend/events.json'

const links=new Map(Object.entries({
  '/':'index','/portal':'portal/index','/prism':'event-01','/iris-prism':'event-01','/summit':'event-01',
  ...Object.fromEntries(['teams','about','contact','committees','event-01','campus-ambassador','events','delegate-portal','fundraiser','sponsorship'].map(x=>['/'+x,x]))
}))
for(const e of events)if(!links.has('/event-'+e.number))links.set('/event-'+e.number,'events')
function authorized(req,env){
  const actual=Buffer.from(req.headers.get('authorization')||'')
  const expected=Buffer.from('Basic '+Buffer.from('iris:'+env.STAGING_PASSWORD).toString('base64'))
  return actual.length===expected.length && timingSafeEqual(actual,expected)
}
async function route(req,env,ctx){
  const url=new URL(req.url),path=url.pathname
  if(!env.STAGING_PASSWORD || env.STAGING_PASSWORD.length<16)
    return new Response('Staging locked. Configure a private test password.',{status:503})
  if(!authorized(req,env))return new Response('Private IRIS staging',{status:401,headers:{'WWW-Authenticate':'Basic realm="IRIS staging"'}})
  if(path.startsWith('/media/'))return media(req,env,ctx)
  const get=req.method==='GET'
  if(path.startsWith('/api/')){
    if(!get && req.method!=='POST')return json({error:'Method not allowed'},405)
    if(path==='/api/contributions' && get)return json({open:false})
    if(['/api/contributions','/api/waitlist'].includes(path))return json({error:'Closed during staging.'},403)
    if(url.origin!==env.APP_ORIGIN)return json({error:'Check APP_ORIGIN in Worker settings.'},403)
    if(path==='/api/seat-counts' && get){
      if(url.search)return json({error:'Query parameters not accepted.'},400)
      let redis=null
      if(env.IRIS_DISABLE_SEAT_CACHE!=='1'){
        try {redis=requireRedis()} catch {}
      }
      return json(await cachedSeats(redis,env.SUPABASE_URL,publicCounts,job=>ctx.waitUntil(job)))
    }
    if(!['/api/account','/api/portal','/api/file','/api/live','/api/telemetry'].includes(path))return json({error:'Not found'},404)
    if(!env.SUPABASE_SECRET_KEY || !env.SUPABASE_PUBLISHABLE_KEY || !env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN)
      return json({error:'Configure Supabase and Redis runtime secrets.'},503)
    if(!get && (req.headers.get('origin')!==env.APP_ORIGIN || req.headers.get('x-iris')!=='portal'))return json({error:'Invalid request origin or header.'},403)
    if((path==='/api/file'||path==='/api/live'||path==='/api/telemetry') && !get)return json({error:'GET required'},405)
    if(path==='/api/account' && get)return json({error:'POST required'},405)
    return withCookies(req,()=>path==='/api/account'?account(req):portal(req, {privateR2:env.IRIS_DOCUMENTS, mediaEnv:env}))
  }
  if(!get && req.method!=='HEAD')return new Response(null,{status:405})
  if(path==='/portal/index.html'||path==='/portal/'){
    url.pathname='/portal'
    return Response.redirect(url,302)
  }
  if(links.has(path))url.pathname='/'+links.get(path)+'.html'
  return env.ASSETS.fetch(new Request(url,{method:req.method}))
}
export default {
 async fetch(req,env,ctx){
   let res
   try {res=await route(req,env,ctx)}
   catch {console.error('IRIS staging request failed');res=json({error:'Staging service unavailable'},503)}
   const out=new Response(res.body,res)
   out.headers.set('Cache-Control','private, no-store')
   out.headers.set('X-Robots-Tag','noindex, nofollow')
   out.headers.set('X-Content-Type-Options','nosniff')
   out.headers.set('Referrer-Policy','no-referrer')
   out.headers.set('X-Frame-Options','DENY')
   if(!out.headers.has('Content-Security-Policy'))
    out.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
   return out
 }
}
