import {test} from 'node:test'
import assert from 'node:assert/strict'
import {IT} from '../api/roles.mjs'
import {telemetry} from '../production/telemetry.mjs'
const request=(role=IT)=>new Request('https://iris.invalid/api/telemetry?'+new URLSearchParams({event:'p',role}))
const env={B2_ENDPOINT:'s3.eu-central-003.backblazeb2.com',B2_PRIVATE_BUCKET:'private-test',B2_PUBLIC_BUCKET:'public-test',B2_PUBLIC_KEY_ID:'public-id',B2_PUBLIC_APPLICATION_KEY:'secret-public',B2_KEY_ID:'private-id',B2_APPLICATION_KEY:'secret-private',BREVO_API_KEY:'secret-brevo',IRIS_CF_ACCOUNT_ID:'test-account',IRIS_CF_ANALYTICS_TOKEN:'secret-analytics'}
const db={dbBytes:1048576,rows:15,linked:1,members:2,pending:1,tickets:0,papers:1,proofs:1,privateCount:2,privateBytes:180,assets:1,signals:3,actions:4,privateSample:'secret-file',assetSample:'secret-photo.webp'}
const store={telemetry:async()=>db}
const redis={pipeline:()=>({ping(){return this},dbsize(){return this},async exec(){return ['PONG',0]}})}
test('wrong role or revoked membership stops all provider requests',async()=>{
 let n=0
 const denied={telemetry:async()=>{n++;return null}}
 for(const role of ['Founder',IT])await assert.rejects(telemetry(request(role),env,{},denied,redis,()=>n++),e=>e.status===403)
 assert.equal(n,1)
})
test('signed metadata checks and numeric account summaries exclude all credentials and object keys',async()=>{
 const sent=[]
 const res=await telemetry(request(),env,{},store,redis,async (input,opts)=>{
  if(typeof input==='string'){
    assert.equal(opts.redirect,'manual')
    if(input.includes('brevo.com')){
     assert.equal(opts.headers['api-key'],env.BREVO_API_KEY)
     return Response.json({requests:6,delivered:5,address:'secret-address'})
    }
    assert.equal(opts.headers.Authorization,'Bearer secret-analytics')
    return Response.json({data:{viewer:{accounts:[{workersInvocationsAdaptive:[{sum:{requests:35,subrequests:6,errors:0}}]}]}}})
  }
  if(input.method==='GET'){
   assert.match(input.url,/\/portal\/iris-health-(backup|restore)$/)
   return new Response(null,{status:404})
  }
  assert.equal(input.method,'HEAD')
  assert.equal(input.redirect,'manual')
  const key=input.url.includes('/portal/')?'private-id':'public-id'
  assert.ok(input.headers.get('authorization').includes(key))
  sent.push(key)
  return new Response(null)
 })
 assert.equal(res.headers.get('Cache-Control'),'private,no-store')
 const data=await res.json()
 assert.deepEqual(sent.sort(),['private-id','public-id'])
 assert.equal(data.cache.keys,0)
 assert.equal(data.worker.requests,35)
 assert.equal(data.mail.delivered,5)
 assert.doesNotMatch(JSON.stringify(data),/secret|test-account|private-id|public-id/)
})
test('denied email, missing analytics, Redis outage and missing objects stay distinct',async()=>{
 const res=await telemetry(request(),{...env,IRIS_CF_ANALYTICS_TOKEN:''},{},store,{},async input=>
  new Response(null,{status:typeof input==='string'?403:404}))
 const data=await res.json()
 assert.equal(data.cache.state,'failed')
 assert.equal(data.mail.state,'denied')
 assert.equal(data.worker.state,'setup')
 assert.equal(data.assets.state,'failed')
 assert.equal(data.privateFiles.state,'failed')
 assert.equal(data.counts.members,2)
})

import {workspace} from '../api/portal.mjs'
test('manual allowances retain the newest value per resource and unit, including zero',()=>{
 const rows=[{kind:'User',id:'a',name:'Test',status:'Active'},
  {kind:'Member',e:'p',id:'m',user:'a',roles:[IT],status:'Active'},
  {kind:'Event',id:'p',name:'Prism',status:'Draft'}]
 const open=()=>workspace(rows,'a')
 for(const [unit,used] of [['commands','5'],['MiB','80'],['Commands','0']])
  open().apply('quota',{service:'Redis',unit,used,limit:'100'})
 const readings=open().view.pages.Infrastructure.rows
 assert.equal(readings.length,2)
 assert.deepEqual(readings.map(r=>r.progress).sort(),[0,80])
})

test('recovery only trusts recent, correctly scoped B2 reports and distinguishes archive from restore',async()=>{
 async function run(result,age,jobOverride){
  const send=async req=>{
   if(req.method!=='GET')return new Response(null,{status:404})
   const job=req.url.endsWith('-backup')?'backup':'restore'
   const body=JSON.stringify({job:jobOverride||job,result:job==='backup'?result:'failed',extra:'secret-data'})
   return new Response(body,{headers:{'Content-Length':String(body.length),'Last-Modified':new Date(Date.now()-age).toUTCString()}})
  }
  const data=await (await telemetry(request(),env,{},store,redis,send)).json()
  assert.doesNotMatch(JSON.stringify(data),/secret-data/)
  return data
 }
 const good=await run('passed',0)
 assert.equal(good.backupRun.state,'ok')
 assert.equal(good.restoreRun.state,'failed')
 assert.ok(good.restoreRun.at)
 assert.equal((await run('passed',40*3600000)).backupRun.state,'stale')
 assert.equal((await run('passed',0,'restore')).backupRun.at,undefined)
 assert.equal((await run('unknown',0)).backupRun.state,'failed')
})
