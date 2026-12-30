import test from 'node:test'
import assert from 'node:assert/strict'
import {authClient,verifiedIdentity} from '../auth.mjs'
import {connect} from '../api/service.mjs'
const user={id:'123',email:'Member@example.invalid',email_confirmed_at:'2026-12-30',user_metadata:{role:'Founder'}}
const fixture=u=>({getUser:async()=>({data:{user:u}})})
test('only confirmed, non-anonymous accounts get a portal identity',async()=>{
 for(const value of [null,{...user,email_confirmed_at:null},{...user,is_anonymous:true}])
  await assert.rejects(verifiedIdentity(fixture(value)))
 assert.deepEqual(await verifiedIdentity(fixture(user)),{subject:'123',email:'member@example.invalid'})
})
test('no re-link of an account already bound to a different provider identity',async()=>{
 const identity=await verifiedIdentity(fixture(user))
 assert.throws(()=>connect([{kind:'User',identity:'old',email:identity.email}],identity,false),/linked/)
 assert.throws(()=>connect([{kind:'User',identity:'123',status:'Disabled'}],identity,false),/disabled/)
})
test('an active invitation gives only its server-assigned role',async()=>{
 const identity=await verifiedIdentity(fixture(user))
 const rows=[{kind:'Event',id:'p'},{kind:'Invitation',e:'p',email:identity.email,roles:['Delegate'],status:'Pending'}]
 const {changed}=connect(rows,identity,false)
 assert.deepEqual(changed.find(r=>r.kind==='Member').roles,['Delegate'])
})
test('unconfigured staging fails closed',()=>{
 assert.throws(()=>authClient({},{}),/not configured/)
})
test('only verified owner receives the initial Founder invitation',async()=>{
 const email='iris.summit.27@gmail.com'
 const entries=()=>[{id:'prism',kind:'Event',status:'Draft'},{kind:'Invitation',roles:['Founder'],email,e:'prism',status:'Pending'}]
 const outsider=await verifiedIdentity(fixture(user))
 assert(!connect(entries(),outsider,false).changed.some(r=>r.kind==='Member'))
 await assert.rejects(verifiedIdentity(fixture({...user,email,email_confirmed_at:null})))
 const owner=await verifiedIdentity(fixture({...user,email}))
 const records=entries()
 const grant=connect(records,owner,false)
 assert.deepEqual(grant.changed.find(r=>r.kind==='Member').roles,['Founder'])
 assert.equal(records[1].status,'Activated')
 assert.equal(connect(records,owner,false).changed.length,0)
})
