// Standalone offline smoke test. Never use a production binding or production files.
import { getPlatformProxy } from 'wrangler'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import {privateObjects, storage} from '../portal/production/storage.mjs'

const dir=await mkdtemp(join(tmpdir(),'iris-docs-'))
const configPath=join(dir,'wrangler.json')
let proxy
try{
  await writeFile(configPath,JSON.stringify({
    name:'iris-documents-test', compatibility_date:'2026-06-01',
    r2_buckets:[{binding:'IRIS_DOCUMENTS',bucket_name:'iris-private-test'}],
  }))
  proxy=await getPlatformProxy({configPath,persist:false})
  const store=storage({},privateObjects(proxy.env.IRIS_DOCUMENTS))
  const key=crypto.randomUUID()
  const file=new Blob(['private artwork'])
  await store.put(key,file)
  assert.equal(await new Response(await store.get(key)).text(),await file.text())
  assert.equal(await store.get('absent'),undefined)
  assert.equal(await proxy.env.IRIS_DOCUMENTS.get(key),null)
  console.log('PASS isolated R2 upload, scoped read and missing object')
}finally{
  await proxy?.dispose()
  await rm(dir,{recursive:true,force:true})
}
