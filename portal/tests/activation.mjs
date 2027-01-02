import {test} from 'node:test'
import assert from 'node:assert/strict'
import {activationIssuer} from '../api/activation.mjs'
import {workspace} from '../api/portal.mjs'
import {handle} from '../api/service.mjs'
import {CA, IT, DA} from '../api/roles.mjs'

const email='member@example.invalid', origin='https://iris.invalid'
function fixture() {
  const rows=[
    {kind:'Event',id:'p',name:'Prism',status:'Published'},
    {kind:'User',name:'Tech',id:'it',status:'Active',email:'it@example.invalid',identity:'tech'},
    {kind:'Member',id:'m',user:'it',roles:[IT,DA],e:'p',status:'Active'},
    {kind:'Invitation',id:'i',e:'p',name:'New',email,roles:[CA],status:'Pending'}
  ]
  const as=(role=IT)=>workspace(rows,'it',{role,event:'p'})
  return {rows,as}
}
test('technician action is scoped, confirmed and unavailable to existing, revoked or privileged accounts',()=>{
  const {rows,as}=fixture(), values={confirmed:'Agreed'}
  assert.throws(()=>as(DA).apply('activation:i',values))
  assert.throws(()=>as().apply('activation:i',{}))
  assert.throws(()=>as().apply('activation:unknown',values))
  assert.equal(as().activationTargets.get('activation:i'),email)
  rows[3].status='Cancelled'
  assert.equal(as().activationTargets.size,0)
  rows[3].status='Pending'
  rows[3].roles=['Founder']
  assert.equal(as().activationTargets.size,0)
  rows[3].roles=[CA]
  as().apply('provision',{invite:'i'})
  const m=rows.find(r=>r.kind==='Member' && r.user!=='it')
  assert.equal(as().activationTargets.get('activation:'+m.id),email)
  m.status='Revoked'
  assert.equal(as().activationTargets.size,0)
  m.status='Active'
  rows.find(x=>x.id===m.user).identity='linked'
  assert.equal(as().activationTargets.size,0)
})
test('only an invite code for the selected unconfirmed account is returned by the Supabase SDK',async t=>{
  const limits=[]
  const body={email,id:'id',verification_type:'invite',email_otp:'012345',action_link:'private',hashed_token:'private'}
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(String(url),'https://example.invalid/auth/v1/admin/generate_link')
    const data=JSON.parse(init.body)
    assert.equal(data.type,'invite')
    assert.equal(data.email,email)
    return Response.json(body)
  })
  const issue=activationIssuer({SUPABASE_URL:'https://example.invalid',SUPABASE_SECRET_KEY:'test-only'},async (...args)=>limits.push(args))
  assert.equal(await issue('tech',email),'012345')
  assert.equal(limits.length,2)
  body.email_confirmed_at='2026-01-01'
  await assert.rejects(issue('tech',email),/Cannot issue/)
  delete body.email_confirmed_at
  body.verification_type='recovery'
  await assert.rejects(issue('tech',email),/Cannot issue/)
})
test('audit precedes disclosure and code never enters the workspace or audit',async()=>{
  const {rows}=fixture()
  const events=[]
  const store={load:async()=>({rows,rev:3}),save:async(_,changes)=>{
    assert.equal(changes.length,1)
    assert.equal(changes[0].kind,'Audit')
    assert.equal(changes[0].target,'i')
    events.push('audit')
  },issueActivation:async(actor,recipient)=>{
    assert.equal(actor,'tech')
    assert.equal(recipient,email)
    events.push('code')
    return '001234'
  }}
  const body=new FormData()
  body.set('key','activation:i')
  body.set('rev','3')
  body.set('values',JSON.stringify({confirmed:'Agreed',email:'ignored@example.invalid'}))
  const response=await handle(new Request(origin+'/api/portal?event=p',{method:'POST',headers:{origin,'x-iris':'portal'},body}),
    store,{subject:'tech',email:'it@example.invalid'})
  assert.deepEqual(events,['audit','code'])
  assert.match(response.headers.get('cache-control'),/no-store/)
  assert.equal((await response.json()).activationCode,'001234')
  assert.doesNotMatch(JSON.stringify(rows),/001234/)
})
