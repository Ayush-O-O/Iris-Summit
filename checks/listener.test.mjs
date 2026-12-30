import assert from 'node:assert/strict'
import test from 'node:test'
import {listen} from './listener.mjs'
test('private broadcast only triggers a fresh read and stops on teardown',async()=>{
 let count=0,emit,removed=false
 const client={
  realtime:{setAuth:async t=>assert.equal(t,'fixture')},
  channel:(name,opts)=>{
   assert.equal(name,'iris:event:p')
   assert(opts.config.private)
   return {on(type,filter,fn){emit=fn;return this},subscribe(){}}
  },removeChannel:()=>{removed=true}
 }
 const stop=await listen(client,'p',async()=>({token:'fixture',expiresAt:Date.now()+90000}),()=>count++)
 emit();emit()
 await new Promise(r=>setTimeout(r,300))
 assert.equal(count,1)
 stop();assert(removed)
 await assert.rejects(listen(client,'p',async()=>({token:'stale',expiresAt:1})))
})
