import test from 'node:test'
import assert from 'node:assert/strict'
import {handle} from '../api/service.mjs'
import {viewTag,unchanged} from '../production/conditional.mjs'
const identity={subject:'fixture',email:'user@example.invalid'}
const url='https://iris.invalid/api/portal?event=p&role=Founder'
test('quiet polls skip workspace reads until a commit, then permissions are checked again',async()=>{
 let reads=0,rev=1
 const store={revision:async()=>rev,load:async()=>{
  reads++
  return {rev,rows:[{id:'a',kind:'User',identity:'fixture',name:'test',status:'Active'},
   {id:'p',kind:'Event',name:'test',status:'Draft'},
   {id:'m',kind:'Member',user:'a',e:'p',roles:['Founder'],status:rev===1?'Active':'Suspended'}]}
 }}
 const data=await (await handle(new Request(url),store,identity)).json()
 const req=()=>new Request(url,{headers:{'X-Iris-View':data.viewTag}})
 for(let i=0;i<50;i++)assert.equal((await handle(req(),store,identity)).status,204)
 assert.equal(reads,1)
 rev++
 await assert.rejects(handle(req(),store,identity),e=>e.status===403)
 assert.equal(reads,2)
})
test('tags bind to verified account, role, event, revision and time, and never skip private file authorization',async()=>{
 const tag=viewTag(identity,'p','Founder',1)
 const req=(path=url)=>new Request(path,{headers:{'X-Iris-View':tag}})
 const store={revision:async()=>1}
 assert.equal(await unchanged(req(),store,identity),true)
 for(const path of [url.replace('Founder','Finance'),url.replace('event=p','event=q'),url.replace('/portal','/file')])
  assert.equal(await unchanged(req(path),store,identity),false)
 assert.equal(await unchanged(req(),store,{...identity,subject:'other'}),false)
 assert.equal(await unchanged(req(),{revision:async()=>{throw Error()}},identity),false)
 assert.notEqual(tag,viewTag(identity,'p','Founder',1,Date.now()+300000))
})
