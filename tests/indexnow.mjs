import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {notify,keyPath,keyResponse} from '../cloudflare/indexnow.mjs'
import {pages,publicOrigin} from '../cloudflare/public-pages.mjs'

const hashes=JSON.parse(await readFile('dist/indexnow-pages.json','utf8'))
const assets={fetch:async()=>Response.json(hashes)}
const data=new Map()
const redis={get:k=>data.get(k),set(k,v,opts){
  if(opts?.nx&&data.has(k))return null
  data.set(k,v)
  return 'OK'
}}
const requests=[]
let status=202
const send=async(url,init)=>{
  assert.equal(url,'https://api.indexnow.org/indexnow')
  const body=JSON.parse(init.body)
  assert.equal(body.key,await keyResponse(true).text())
  assert.equal(body.keyLocation,publicOrigin+keyPath)
  requests.push(body.urlList)
  return {status}
}
hashes['/portal']='a'.repeat(64)
await Promise.all([notify(redis,assets,send),notify(redis,assets,send)])
await notify(redis,assets,send)
assert.deepEqual(requests,[Object.keys(pages).map(path=>publicOrigin+path)])
hashes['/prism']='0'.repeat(64)
status=429
await notify(redis,assets,send)
await notify(redis,assets,send)
assert.equal(requests.length,2)
assert.deepEqual(requests[1],[publicOrigin+'/prism'])
for(const k of data.keys())if(k.includes(':lock:'))data.delete(k)
status=200
await notify(redis,assets,send)
await notify(redis,assets,send)
assert.deepEqual(requests.slice(2),[[publicOrigin+'/prism']])
console.log('IndexNow allowlist, concurrency, change detection and retry passed')
const state='iris:indexnow:v1'
assert.equal(data.get(state+':last-failure').status,429)
assert.equal(data.get(state).source,'worker')
const accepted=data.get(state)
hashes['/about']='1'.repeat(64)
await notify(redis,assets,async()=>{throw Error('private details')})
assert.equal(data.get(state),accepted)
assert.equal(data.get(state+':last-failure').status,'network')
assert.ok(!JSON.stringify(data.get(state+':last-failure')).includes('private details'))
