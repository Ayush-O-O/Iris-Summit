import {AwsClient} from 'aws4fetch'
import {need} from '../api/roles.mjs'

const types = {pdf:'application/pdf', jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp'}
const value = input => typeof input === 'string' ? input.trim() : ''
function settings(env) {
  const missing = ['B2_ENDPOINT','B2_PUBLIC_BUCKET','B2_PUBLIC_KEY_ID','B2_PUBLIC_APPLICATION_KEY']
    .filter(k => !value(env[k]))
  need(!missing.length, 'Missing Worker runtime settings: ' + missing.join(', ') + '. Save and deploy in Production.',503)
  const match = /^(?:https:\/\/)?s3\.([a-z0-9-]+)\.backblazeb2\.com\/?$/i.exec(value(env.B2_ENDPOINT))
  need(match,'Check B2_ENDPOINT. Use the S3 endpoint without a bucket path.',503)
  const bucket = value(env.B2_PUBLIC_BUCKET)
  const accessKeyId = value(env.B2_PUBLIC_KEY_ID)
  const secretAccessKey = value(env.B2_PUBLIC_APPLICATION_KEY)
  need(/^[a-zA-Z0-9-]{6,50}$/.test(bucket),'B2_PUBLIC_BUCKET must contain only the bucket name, without a URL or assets/ prefix.',503)
  need(bucket.toLowerCase() !== value(env.B2_PRIVATE_BUCKET).toLowerCase(),
    'B2_PUBLIC_BUCKET matches the private bucket. Use your separate public assets bucket.',503)
  need(accessKeyId !== value(env.B2_KEY_ID),
    'B2_PUBLIC_KEY_ID matches the private key ID. Use the new assets key ID and its matching application key.',503)
  need(secretAccessKey !== value(env.B2_APPLICATION_KEY),
    'B2_PUBLIC_APPLICATION_KEY matches the private key. Use the separate assets application key.',503)
  need(accessKeyId !== secretAccessKey,'B2_PUBLIC_KEY_ID and B2_PUBLIC_APPLICATION_KEY contain the same value. Check both fields.',503)
  return {region:match[1].toLowerCase(),bucket,accessKeyId,secretAccessKey}
}
export function mediaIssue(env) {
  try { settings(env); return '' }
  catch (error) {return error.status===503 ? error.message : 'Check the public storage configuration.'}
}
function contentType(key) {
  const match = /^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.(pdf|jpe?g|png|webp)$/i.exec(key)
  return key.length<=300 && match && types[match[1].toLowerCase()]
}
async function object(env,key,method,body,send,probe=false,version='') {
  const {region,bucket,accessKeyId,secretAccessKey}=settings(env)
  const type=contentType(key)
  need(type,'Invalid media path.',400)
  const client=new AwsClient({accessKeyId,secretAccessKey,region,service:'s3',retries:0})
  const req=await client.sign('https://s3.'+region+'.backblazeb2.com/'+bucket+'/assets/'+key+(version?'?versionId='+encodeURIComponent(version):''),{
    method,body,redirect:'manual',signal:AbortSignal.timeout(20000),
    headers:method==='PUT'?{'Content-Type':type}:probe?{Range:'bytes=0-0'}:{},
  })
  return send(req)
}
async function metadata(env,key,send) {
  const res=await object(env,key,'HEAD',undefined,send)
  if(res.status!==405 && res.status<500)return res
  // A gateway may reject HEAD even though the object is readable.
  await res.body?.cancel()
  const check=await object(env,key,'GET',undefined,send,true)
  await check.body?.cancel()
  return new Response(null,{status:check.status===206?200:check.status})
}
export async function headMedia(env,key,send=fetch) {
  const res=await metadata(env,key,send)
  need(res.ok,'Asset metadata unavailable.',503)
  return res
}
export async function putMedia(env,key,file,send=fetch) {
  need(file.size<=5242880,'Maximum public file size is 5 MB.',400)
  const res=await object(env,key,'PUT',await file.arrayBuffer(),send)
  need(res.status!==401 && res.status!==403,'Backblaze denied the upload. Check the assets key pair, bucket, write access and assets/ prefix.',503)
  need(res.status!==404,'Backblaze could not find the public assets bucket. Check B2_PUBLIC_BUCKET and B2_ENDPOINT.',503)
  need(res.ok,'Backblaze upload failed (HTTP '+res.status+').',503)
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
  const res=head?await metadata(env,key,send):await object(env,key,req.method,undefined,send)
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

export async function removeMedia(env,key,send=fetch){
 const head=await object(env,key,'HEAD',undefined,send)
 if(head.status===404)return
 const version=head.headers.get('x-amz-version-id')
 need(head.ok && version && version!=='null','Cannot confirm B2 image version.',503)
 const res=await object(env,key,'DELETE',undefined,send,false,version)
 need(res.ok,'B2 removal failed.',503)
}
