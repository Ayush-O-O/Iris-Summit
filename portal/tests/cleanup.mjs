import assert from 'node:assert/strict'
import {cleanup} from '../../cloudflare/cleanup.mjs'
const env={B2_ENDPOINT:'s3.eu-central-003.backblazeb2.com',B2_PRIVATE_BUCKET:'private-test',B2_KEY_ID:'private',B2_APPLICATION_KEY:'test-private',B2_PUBLIC_BUCKET:'public-test',B2_PUBLIC_KEY_ID:'public',B2_PUBLIC_APPLICATION_KEY:'test-public'}
const keys=[crypto.randomUUID(),crypto.randomUUID()+'.webp']
const done=[]
const store={lifecycle:async(op,k)=>op==='sweep'?keys:done.push(k)}
await cleanup(env,store,async req=>{
 if(req.method==='HEAD')return new Response(null,{headers:{'x-amz-version-id':'testversion'}})
 assert.equal(req.method,'DELETE')
 assert.equal(new URL(req.url).searchParams.get('versionId'),'testversion')
 return new Response(null,{status:204})
})
assert.deepEqual(done,keys)
await assert.rejects(cleanup(env,store,async()=>new Response(null,{status:403})))
await assert.rejects(cleanup(env,{lifecycle:async()=>['evidence.pdf']},async()=>{throw Error('unexpected')}),/Invalid cleanup key/)
assert.equal(done.length,2)
