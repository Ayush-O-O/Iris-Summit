import test from 'node:test'
import assert from 'node:assert/strict'
import { brevo, finishMail, startMail } from '../api/invitations.mjs'
import { handle, connect } from '../api/service.mjs'
import { workspace } from '../api/portal.mjs'

const env = {APP_ORIGIN:'https://iris.example', BREVO_API_KEY:'dummy', IRIS_WORKER_STAGE:'1', STAGING_PASSWORD:'private-value'}
const founder = {subject:'founder', email:'owner@example.invalid'}
const values = {name:'Test <img>', email:'member@example.invalid', roles:['Advisor I','Technical & Digital Operations']}
const noop = async () => {}
function fixture(request, config = env) {
  const rows = []
  const {me,changed} = connect(rows, founder, true)
  for (const row of changed) if (!rows.includes(row)) rows.push(row)
  let revision = 1
  const store = {
    mailer:brevo(config, noop, request),
    load:async()=>({rows:structuredClone(rows),rev:revision}),
    save:async(rev, changes)=>{
      assert.equal(rev,revision++)
      for (const r of changes) {
        const old = rows.find(x=>x.id === r.id)
        if (old) Object.assign(old,structuredClone(r))
        else rows.push(structuredClone(r))
      }
    },
  }
  async function post(key, input=values, rev=revision) {
    const body = new FormData()
    body.set('key',key)
    body.set('values',JSON.stringify(input))
    body.set('rev',String(rev))
    const origin = env.APP_ORIGIN
    const res = await handle(new Request(origin+'/api/portal',{method:'POST',body,
      headers:{origin,'x-iris':'portal'}}), store, founder)
    return res.json()
  }
  return {store, rows, post, invitation:()=>rows.find(x=>x.kind==='Invitation'),
    as:role=>workspace(rows, me.id, {role})}
}

test('only explicitly enabled domain mail switches invitation sender and replies', async()=>{
  for (const flag of [undefined, '0', '1']) {
    let payload
    const mailer = brevo({...env, IRIS_DOMAIN_MAIL:flag}, noop, async (_, options)=>{
      payload = JSON.parse(options.body)
      return Response.json({messageId:'<test>'},{status:201})
    })
    await mailer.send(values, 'IRIS Prism')
    assert.deepEqual(payload.sender, flag === '1'
      ? {name:'IRIS Secretariat', email:'secretariat@irissummit.online'}
      : {name:'IRIS Summit', email:'iris.summit.27@gmail.com'})
    assert.deepEqual(payload.replyTo, flag === '1'
      ? {name:'IRIS Summit', email:'contact@irissummit.online'} : payload.sender)
  }
})

test('authorized save precedes branded send, status query sends no mail, activation still works', async()=>{
  let calls = 0, payload, committed, query
  const f = fixture(async(url, options)=>{
    if (options.method === 'POST') {
      committed = f.invitation()?.mail.state
      payload = JSON.parse(options.body)
      calls++
      return Response.json({messageId:'<first>'},{status:201})
    }
    query = new URL(url).searchParams.get('messageId')
    return Response.json({events:[
      {messageId:'<other>',email:values.email,event:'hardBounce'},
      {messageId:'<first>',email:values.email,event:'delivered'},
    ]})
  })
  assert.match((await f.post('invite')).message,/Accepted/)
  assert.equal(committed,'sending')
  assert.deepEqual(payload.to,[{email:values.email}])
  assert.match(payload.htmlContent,/Test &lt;img&gt;/)
  assert.match(payload.htmlContent,/Technical &amp; Digital Operations/)
  for (const part of [payload.htmlContent, payload.textContent]) {
    assert.ok(part.includes(env.APP_ORIGIN+'/portal?mode=activate'))
    assert.doesNotMatch(part, /localhost|workers\.dev|portal\/index\.html/)
  }
  assert.ok(payload.htmlContent.includes('href="'+env.APP_ORIGIN+'/portal"'))
  assert.ok(payload.htmlContent.includes('mailto:'+payload.replyTo.email))
  assert.ok(!JSON.stringify(payload).includes(env.STAGING_PASSWORD))
  assert.doesNotMatch(payload.textContent + payload.htmlContent, /staging access|private test site/i)
  const i = f.invitation()
  assert.equal(i.status,'Pending')
  assert.equal(f.as().view.pages.Members.rows[0].delivery,'Accepted by Brevo')
  await assert.rejects(f.post('invite',values,1),e=>e.status===409)
  await assert.rejects(f.post('resend:'+i.id),e=>e.status===429)
  assert.throws(()=>f.as('Visitor').apply('resend:'+i.id,{}))
  await f.post('delivery:'+i.id)
  assert.equal(query,'<first>')
  assert.equal(i.mail.state,'delivered')
  assert.equal(calls,1)
  const {changed} = connect(f.rows,{email:i.email,subject:'verified'})
  assert.deepEqual(changed.find(r=>r.kind==='Member').roles,values.roles)
  assert.equal(i.status,'Activated')
  await assert.rejects(f.post('resend:'+i.id))
})

test('legacy and failed invites can resend only to saved recipient',async()=>{
  let calls=0, to
  const f=fixture(async(url, opts)=>{
    calls++
    to=JSON.parse(opts.body).to[0].email
    return calls===1 ? new Response('private detail',{status:401}) : Response.json({messageId:'new'})
  })
  assert.match((await f.post('invite')).message,/Send failed/)
  const i=f.invitation()
  assert.equal(i.status,'Pending')
  delete i.mail
  await f.post('resend:'+i.id,{email:'wrong@example.invalid'})
  assert.equal(to,values.email)
  assert.equal(i.mail.messageId,'new')
  assert.equal(calls,2)
  await f.post('cancel:'+i.id)
  await assert.rejects(f.post('resend:'+i.id))
})

test('no request on missing credentials or failed commit, timeout is uncertain',async()=>{
  let calls=0
  const request=async()=>{calls++; throw Error('timeout')}
  const f=fixture(request,{})
  await f.post('invite')
  assert.equal(f.invitation().mail.state,'missing')
  const g=fixture(request)
  g.store.save=async()=>{throw Error('conflict')}
  await assert.rejects(g.post('invite'))
  assert.equal(calls,0)
  const h=fixture(request)
  await h.post('invite')
  assert.equal(h.invitation().mail.state,'unknown')
  assert.equal(calls,1)
})

test('status conflict cannot overwrite cancellation or send twice',async()=>{
  let calls=0
  const i={kind:'Invitation',id:'id',status:'Pending',mail:startMail(Date.now())}
  const store={mailer:{send:async()=>{calls++;return {state:'accepted'}}},
    save:async()=>{throw Object.assign(Error(),{status:409})},
    load:async()=>({rows:[{...i,status:'Cancelled'}],rev:10})}
  assert.match(await finishMail(store,founder,i,'IRIS',8,false),/changed/)
  assert.equal(calls,1)
})

test('rate limits, bounces and deferred events have distinct outcomes',async()=>{
  const i={...values,mail:{messageId:'one',state:'accepted'}}
  const api=brevo(env,async()=>{throw {status:429}},noop)
  assert.equal((await api.send(i,'IRIS')).state,'limited')
  for(const [event,state] of [['hardBounce','bounced'],['blocked','blocked'],['deferred','deferred'],['request','accepted']]){
    const client=brevo(env,noop,async()=>Response.json({events:[{event,messageId:'one',email:i.email}]}))
    assert.equal(await client.check(i),state)
  }
})

test('Worker uses manual redirects and never follows Brevo redirects with credentials',async()=>{
  const paths=[]
  const client=brevo(env,noop,async(url,init)=>{
    paths.push(new URL(url).pathname)
    // The staging compatibility date supports only manual and follow.
    assert.equal(init.redirect,'manual')
    return Response.redirect('https://example.invalid/',307)
  })
  const invite={...values,mail:{messageId:'one'}}
  assert.equal((await client.send(invite,'IRIS')).state,'rejected')
  await assert.rejects(client.check(invite), {name:'Error'})
  assert.deepEqual(paths,['/v3/smtp/email','/v3/smtp/statistics/events'])
})
