import test from 'node:test'
import assert from 'node:assert/strict'
import {media, putMedia} from '../production/media.mjs'
import {workspace} from '../api/portal.mjs'
import {roles} from '../api/roles.mjs'
const env={B2_ENDPOINT:'s3.eu-central-003.backblazeb2.com',B2_PUBLIC_BUCKET:'iris-public-assets',B2_PRIVATE_BUCKET:'iris-private-files',B2_PUBLIC_KEY_ID:'public-id',B2_PUBLIC_APPLICATION_KEY:'demo',B2_KEY_ID:'private-id',B2_APPLICATION_KEY:'other',APP_ORIGIN:'https://iris.invalid'}
const req=(key,method='GET')=>new Request(env.APP_ORIGIN+'/media/'+key,{method,headers:{authorization:'Basic staging',cookie:'test=sensitive'}})
test('only Founder can publish. Public assets do not enter private file links',()=>{
 for(const role of roles){
  const rows=[{kind:'User',id:'a',email:'x@example.invalid',name:'A',status:'Active'},{kind:'Member',e:'p',id:'m',user:'a',roles:[role],status:'Active'},{kind:'Event',id:'p',name:'Prism',status:'Draft'}]
  const w=()=>workspace(rows,'a')
  const publish=()=>w().apply('publishAsset',{title:'Guide'},{key:'abc',size:50,type:'application/pdf'})
  if(role!=='Founder'){assert.throws(publish);continue}
  publish()
  assert.equal(w().view.pages['Public assets'].rows[0].mediaPath,'/media/abc.pdf')
  assert(!w().files.has('abc'))
 }
})
test('public bucket credentials, prefix, streaming, cache and isolation',async()=>{
 const cache=new Map(),pending=[]
 const edge={match:r=>cache.get(r.url)?.clone(),put:async(r,res)=>{
   assert.equal([...r.headers].length,0)
   assert.equal(res.headers.get('Cache-Control'),'public, max-age=86400')
   cache.set(r.url,res)
 }}
 let calls=0
 const send=async r=>{
   calls++
   assert.equal(r.url,'https://s3.eu-central-003.backblazeb2.com/iris-public-assets/assets/file.pdf')
   assert(!r.headers.has('cookie'))
   assert.match(r.headers.get('authorization'),/Credential=public-id\//)
   if(r.method==='PUT')assert.equal(await r.text(),'%PDF-sample')
   return new Response('%PDF-sample',{headers:{'Set-Cookie':'do-not-forward','X-Bz-File-Id':'private'}})
 }
 await putMedia(env,'file.pdf',new Blob(['%PDF-sample']),send)
 const get=r=>media(r,env,{waitUntil:p=>pending.push(p)},edge,send)
 const res=await get(req('file.pdf'))
 assert.equal(res.headers.get('content-type'),'application/pdf')
 assert(!res.headers.has('set-cookie')&&!res.headers.has('x-bz-file-id'))
 assert.equal(await res.text(),'%PDF-sample')
 await Promise.all(pending)
 assert.equal(await (await get(req('file.pdf?query=1'))).text(),'%PDF-sample')
 assert.equal((await get(req('file.pdf','HEAD'))).body,null)
 for(const path of ['', 'portal%2Ffile.pdf','%2e%2e/secret.pdf','test.html','test.svg','a//b.jpg'])
   assert.equal((await get(req(path))).status,404)
 assert.equal((await get(req('file.pdf','POST'))).status,405)
 assert.equal(calls,2)
 for(const override of [{B2_PUBLIC_KEY_ID:env.B2_KEY_ID},{B2_PUBLIC_BUCKET:env.B2_PRIVATE_BUCKET},{B2_PUBLIC_APPLICATION_KEY:''}])
   await assert.rejects(media(req('file.pdf'),{...env,...override},null,edge,send))
})

import {mediaIssue} from '../production/media.mjs'
test('Founder diagnostics name only the problem fields and never reveal credentials',async()=>{
 assert.equal(mediaIssue(env),'')
 for(const name of ['B2_ENDPOINT','B2_PUBLIC_BUCKET','B2_PUBLIC_KEY_ID','B2_PUBLIC_APPLICATION_KEY']){
   const problem=mediaIssue({...env,[name]:'  '})
   assert.ok(problem.includes(name))
   assert(!problem.includes(env.B2_PUBLIC_KEY_ID))
   assert(!problem.includes(env.B2_PUBLIC_APPLICATION_KEY))
 }
 for(const [name,value] of [['B2_PUBLIC_BUCKET',env.B2_PRIVATE_BUCKET],['B2_PUBLIC_KEY_ID',env.B2_KEY_ID],['B2_PUBLIC_APPLICATION_KEY',env.B2_APPLICATION_KEY]]){
   const problem=mediaIssue({...env,[name]:' '+value+' '})
   assert.ok(problem.includes(name))
   assert(!problem.includes(value))
 }
 assert.equal(mediaIssue({...env,B2_PUBLIC_BUCKET:' iris-public-assets '}),'')
 await assert.rejects(putMedia(env,'a.png',new Blob(['test']),async()=>new Response(null,{status:403})),/Backblaze denied/)
})

test('public metadata retries transient failures with one byte and respects denied or missing objects',async()=>{
 const {headMedia}=await import('../production/media.mjs')
 const methods=[]
 const send=async r=>{
   methods.push(r.method)
   if(r.method==='HEAD')return new Response(null,{status:502})
   assert.equal(r.headers.get('range'),'bytes=0-0')
   return new Response('a',{status:206})
 }
 assert.equal((await headMedia(env,'file.pdf',send)).status,200)
 const response=await media(req('file.pdf','HEAD'),env,null,null,send)
 assert.equal(response.status,200)
 assert.equal(response.body,null)
 assert.deepEqual(methods,['HEAD','GET','HEAD','GET'])
 for(const status of [401,403,404]){
   let calls=0
   await assert.rejects(headMedia(env,'file.pdf',async()=>{calls++;return new Response(null,{status})}))
   assert.equal(calls,1)
 }
})
