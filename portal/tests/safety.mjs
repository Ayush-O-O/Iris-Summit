import test from 'node:test'
import assert from 'node:assert/strict'
import {handle,json} from '../api/service.mjs'
import {cachedView} from '../production/cache.mjs'
const identity={subject:'a',email:'a@example.invalid'}
const url='https://iris.invalid/api/portal'
test('receipt survives lost acknowledgement after commit',async()=>{
 const files=new Map()
 let committed
 const store={
  load:async()=>({rev:1,rows:[{kind:'PaymentSetup',id:'ps',e:'p',payee:'Test',upi:'test@fixture',file:{key:'testqr'},enabled:true},{id:'a',kind:'User',identity:'a',name:'A',status:'Active'},
    {id:'p',kind:'Event',name:'P',fee:10000,status:'Registrations open'}]}),
  put:(k,v)=>files.set(k,v),remove:k=>files.delete(k),
  save:async(rev,changes)=>{committed=changes.find(r=>r.kind==='Registration');throw Error('timeout')}
 }
 const body=new FormData()
 body.set('file',new File(['%PDF-test'],'receipt.pdf'))
 body.set('key','register')
 body.set('rev','1')
 body.set('values',JSON.stringify({school:'School',phone:'123',preferences:'first',amount:'100',tx:'unique'}))
 await assert.rejects(handle(new Request(url,{method:'POST',headers:{origin:'https://iris.invalid','x-iris':'portal'},body}),store,identity),/timeout/)
 assert.equal(await files.get(committed.file.key).text(),'%PDF-test')
})
test('views partition by account, scope and revision and bypass failed Redis',async()=>{
 let rev=1,n=0
 const redis=new Map()
 const read=(subject='a',suffix='')=>cachedView(new Request(url+suffix),{...identity,subject},{revision:async()=>rev},redis,'fixture',async()=>json({revision:rev,n:++n}))
 await read();await read();assert.equal(n,1)
 await read('b');await read('a','?role=Visitor');assert.equal(n,3)
 rev++;await read();assert.equal(n,4)
 redis.get=()=>{throw Error()}
 await read();assert.equal(n,5)
})
