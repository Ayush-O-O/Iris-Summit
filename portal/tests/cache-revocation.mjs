import test from 'node:test'
import assert from 'node:assert/strict'
import {cachedView} from '../production/cache.mjs'
import {json} from '../api/service.mjs'

test('a revocation committed during Redis read prevents returning the old view',async()=>{
 let revision=7, current, sourceReads=0
 const store={revision:async()=>revision}
 const redis={
  get:async()=>{if(current)revision++;return current},
  set:async(_,body,options)=>{assert.equal(options.ex,10);current=body},
 }
 const request=new Request('https://iris.invalid/api/portal?event=p')
 const read=()=>cachedView(request,{subject:'member',email:'member@example.invalid'},store,redis,'test',async()=>{
  sourceReads++
  return revision===7 ? json({revision,role:'Finance'}) : json({error:'Access denied'},403)
 })
 assert.equal((await read()).status,200)
 assert.equal((await read()).status,403)
 assert.equal(sourceReads,2)
})
test('private files, failed revision lookups and missing namespace never use Redis',async()=>{
 let calls=0
 const redis={get:()=>calls++,set:()=>calls++}
 const store={revision:()=>{throw Error('unavailable')}}
 const run=async()=>json({revision:5})
 for(const [path,epoch] of [['file','test'],['portal',''],['portal','test']]){
  const req=new Request('https://iris.invalid/api/'+path)
  const res=await cachedView(req,{},store,redis,epoch,run)
  assert.equal(res.status,200)
 }
 assert.equal(calls,0)
})
