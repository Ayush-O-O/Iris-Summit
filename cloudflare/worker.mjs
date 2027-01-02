import {cleanup} from './cleanup.mjs'
import {titles} from '../portal/api/designs.mjs'
import {storage} from '../portal/production/storage.mjs'
import {keyPath,keyResponse,afterPage} from './indexnow.mjs'
import {roster,contributions} from './website.mjs'
import {requestOrigin} from '../lib/request-origin.mjs'
import {media} from '../portal/production/media.mjs'
import {withCookies} from './cookies.mjs'
import {portal} from '../portal/server.js'
import {POST as account} from '../app/api/account/route.js'
import {cachedSeats} from '../lib/seat-cache.ts'
import {limit,requireRedis} from '../lib/security.ts'
import {publicCounts} from '../lib/supabase.ts'
import {json} from '../portal/api/service.mjs'
import events from '../frontend/events.json'

import {pages,publicOrigin} from './public-pages.mjs'
const publicPages=new Set(Object.keys(pages))
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
  [...publicPages].map(path=>`<url><loc>${publicOrigin}${path}</loc></url>`).join('')+'</urlset>'

const links=new Map(Object.entries(pages).map(([path,[file]])=>[path,file]))
links.set('/portal','portal/index')
links.set('/teams','teams')
links.set('/delegate-portal','delegate-portal')
links.set('/verify','verify')
const aliases=new Map([['/index','/'],['/iris-prism','/prism'],['/summit','/prism'],['/event-01','/prism']])
for(const [path,[file]] of Object.entries(pages)){
  aliases.set('/'+file+'.html',path)
  if(path!=='/')aliases.set(path+'/',path)
}
for(const e of events)if(!links.has('/event-'+e.number))links.set('/event-'+e.number,'event-preview')
async function route(req,env,ctx){
  const url=new URL(req.url),path=url.pathname
  if(url.origin==='http://irissummit.online' || url.origin==='http://www.irissummit.online' || url.origin==='https://www.irissummit.online'){
    if(!['GET','HEAD'].includes(req.method))return json({error:'Use the main HTTPS domain.'},403)
    url.protocol='https:'
    url.hostname='irissummit.online'
    return Response.redirect(url.href,308)
  }
  if(aliases.has(path) && ['GET','HEAD'].includes(req.method)){
    url.pathname=aliases.get(path)
    return Response.redirect(url.href,308)
  }
  const origin=requestOrigin(req.url,env)
  if(origin!==env.APP_ORIGIN)env={...env,APP_ORIGIN:origin}
  if(/^\/media\/[a-f0-9-]{36}\.(png|webp|jpe?g)$/.test(path) && !await storage(env).lifecycle("visible",path.slice(7)))return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}})
  if(path.startsWith('/media/'))return media(req,env,ctx)
  const get=req.method==='GET'
  if(path==='/team/roster.js' && (get||req.method==='HEAD'))return roster(req,env)
  if((get||req.method==='HEAD') && url.origin===publicOrigin){
    if(path===keyPath)return keyResponse(get)
    if(path==='/sitemap.xml')return new Response(get?sitemap:null,{headers:{'Content-Type':'application/xml; charset=utf-8'}})
    if(path==='/robots.txt')return new Response(get?`User-agent: *\nAllow: /\nSitemap: ${publicOrigin}/sitemap.xml\n`:null,{headers:{'Content-Type':'text/plain; charset=utf-8'}})
  }
  if(path.startsWith('/api/')){
    if(!get && req.method!=='POST')return json({error:'Method not allowed'},405)
    if(['/api/contributions','/api/contributions/qr'].includes(path))return contributions(req,env)
    if(path==='/api/programme' && get)return json(await storage(env).programme())
    if(path==='/api/waitlist')return json({error:'Submissions are currently closed.'},403)
    if(url.origin!==env.APP_ORIGIN)return json({error:'Check APP_ORIGIN in Worker settings.'},403)
    if(path==='/api/verify'){
      if(get||req.headers.get('origin')!==env.APP_ORIGIN||!req.headers.get('content-type')?.startsWith('application/json'))return json(null,403)
      if(Number(req.headers.get('content-length')||Infinity)>512)return json(null,413)
      try {await limit('credential',req.headers.get('cf-connecting-ip')||'shared',15,600)}
      catch {return json(null,429)}
      const data=await req.json().catch(()=>null)
      const code=typeof data?.code==='string'?data.code.trim().toUpperCase():''
      if(!['document','delegate'].includes(data?.kind)||!/^IRIS-[A-Z0-9_-]{1,75}-[A-F0-9]{12}$/.test(code))return json(null)
      const record=await storage(env).verify(data.kind,code)
      if(record?.title)record.title=titles[record.title]||record.title
      return json(record && {...record,checked:Date.now()})
    }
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
  if(/^\/event-[0-9]{2,}$/.test(path))url.pathname='/event-preview.html'
  else if(links.has(path))url.pathname='/'+links.get(path)+'.html'
  return env.ASSETS.fetch(new Request(url,{method:req.method}))
}
export default {
 async scheduled(controller,env){await cleanup(env)},
 async fetch(req,env,ctx){
   let res
   try {res=await route(req,env,ctx)}
   catch {console.error('IRIS request failed');res=json({error:'Service temporarily unavailable.'},503)}
   const out=new Response(res.body,res)
   const url=new URL(req.url)
   const publicAsset=url.pathname.startsWith('/media/') && out.status===200 &&
     out.headers.get('Cache-Control')==='public, max-age=86400'
   if(!publicAsset)out.headers.set('Cache-Control','private, no-store')
   if(url.origin===publicOrigin && out.status===200 && publicPages.has(url.pathname) && out.headers.get('Content-Type')?.startsWith('text/html')){
     out.headers.set('Link',`<${publicOrigin}${url.pathname}>; rel="canonical"`)
     if(req.method==='GET' && ctx?.waitUntil && env.UPSTASH_REDIS_REST_URL)afterPage(ctx,env.ASSETS,requireRedis)
   }else if(url.origin!==publicOrigin || !['/sitemap.xml','/robots.txt','/iris-summit.png','/iris-emblem.png','/iris-icon.png'].includes(url.pathname)){
     out.headers.set('X-Robots-Tag','noindex, nofollow')
   }
   out.headers.set('X-Content-Type-Options','nosniff')
   out.headers.set('Referrer-Policy','no-referrer')
   out.headers.set('X-Frame-Options','DENY')
   if(!out.headers.has('Content-Security-Policy'))
    out.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'")
   return out
 }
}
