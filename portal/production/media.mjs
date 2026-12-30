import {AwsClient} from 'aws4fetch'
import {need} from '../api/roles.mjs'

const types = {pdf:'application/pdf', jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp'}
function settings(env) {
  const match = /^(?:https:\/\/)?s3\.([a-z0-9-]+)\.backblazeb2\.com\/?$/.exec(env.B2_ENDPOINT?.trim())
  const bucket = env.B2_PUBLIC_BUCKET
  need(match && /^[a-zA-Z0-9-]{6,50}$/.test(bucket || '') &&
    bucket !== env.B2_PRIVATE_BUCKET && env.B2_PUBLIC_KEY_ID && env.B2_PUBLIC_KEY_ID !== env.B2_KEY_ID &&
    env.B2_PUBLIC_APPLICATION_KEY && env.B2_PUBLIC_APPLICATION_KEY !== env.B2_APPLICATION_KEY,
    'Check the public assets bucket and its separate B2 credentials.',503)
  return {region:match[1],bucket}
}
function contentType(key) {
  const match = /^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(pdf|jpe?g|png|webp)$/i.exec(key)
  return key.length<=300 && match && types[match[1].toLowerCase()]
}
async function object(env,key,method,body,send) {
  const {region,bucket}=settings(env)
  const type=contentType(key)
  need(type,'Invalid media path.',400)
  const client=new AwsClient({accessKeyId:env.B2_PUBLIC_KEY_ID,
    secretAccessKey:env.B2_PUBLIC_APPLICATION_KEY,region,service:'s3',retries:0})
  const req=await client.sign('https://s3.'+region+'.backblazeb2.com/'+bucket+'/assets/'+key,{
    method,body,redirect:'manual',signal:AbortSignal.timeout(20000),
    headers:method==='PUT'?{'Content-Type':type}:{},
  })
  return send(req)
}
export async function putMedia(env,key,file,send=fetch) {
  need(file.size<=5242880,'Maximum public file size is 5 MB.',400)
  const res=await object(env,key,'PUT',await file.arrayBuffer(),send)
  need(res.ok,'Public asset upload failed. Check the B2 assets key and prefix.',503)
}
export async function media(req,env,ctx,cache=globalThis.caches?.default,send=fetch) {
  const url=new URL(req.url)
  const key=url.pathname.slice('/media/'.length)
  const type=contentType(key)
  if(!url.pathname.startsWith('/media/') || url.origin!==env.APP_ORIGIN || !type)
    return new Response('Not found',{status:404})
  if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405})
  const {bucket,region}=settings(env)
  // Do not cache the browser request or the B2 response headers. Staging auth precedes every lookup.
  const cacheKey=new Request(url.origin+'/media/'+key+'?store='+region+'-'+bucket)
  const head=req.method==='HEAD'
  let hit
  try {hit=await cache?.match(cacheKey)} catch {}
  if(hit)return new Response(head?null:hit.body,{headers:hit.headers})
  const res=await object(env,key,req.method,undefined,send)
  if(!res.ok)return new Response(null,{status:res.status===404?404:502})
  const result=new Response(head?null:res.body,{headers:{
    'Content-Type':type,'Cache-Control':'public, max-age=86400',
    'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",
  }})
  if(!head && ctx && cache){
    ctx.waitUntil(cache.put(cacheKey,result.clone()).catch(()=>{}))
  }
  return result
}
