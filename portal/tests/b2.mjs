import test from 'node:test'
import assert from 'node:assert/strict'
import {b2Bucket} from '../production/b2.mjs'
import {storage} from '../production/storage.mjs'
const env={B2_ENDPOINT:'s3.us-west-004.backblazeb2.com',B2_PRIVATE_BUCKET:'iris-test',B2_KEY_ID:'sample',B2_APPLICATION_KEY:'test-only'}
test('B2 uses regional signed private requests and preserves artwork bytes',async()=>{
  let bytes
  const store=storage({},b2Bucket(env,async req=>{
    assert.equal(req.url,'https://s3.us-west-004.backblazeb2.com/iris-test/portal/art-123')
    assert.equal(req.redirect,'manual')
    assert.match(req.headers.get('authorization'),/us-west-004\/s3\/aws4_request/)
    if(req.method==='PUT')bytes=await req.arrayBuffer()
    return new Response(bytes)
  }))
  await store.put('art-123',new Blob(['sample']))
  assert.equal(await new Response(await store.get('art-123')).text(),'sample')
})
test('B2 rejects invalid endpoints, missing secrets, path traversal and redirects',async()=>{
  let n=0
  const send=async()=>{n++;return Response.redirect('https://example.invalid/')}
  for(const bad of [{B2_APPLICATION_KEY:''},{B2_ENDPOINT:env.B2_ENDPOINT+'.invalid'}])
    await assert.rejects(b2Bucket({...env,...bad},send).get('art'))
  await assert.rejects(b2Bucket(env,send).get('../art'))
  assert.equal(n,0)
  await assert.rejects(b2Bucket(env,send).get('art'),e=>e.status===503)
  assert.equal(n,1)
})
