import test from 'node:test'
import assert from 'node:assert/strict'
import { connect } from '../api/service.mjs'
import { workspace } from '../api/portal.mjs'
import {
  roles,
  FIN,
  EB,
  CA,
  DA,
  CH,
  DEL,
  BH,
  SP,
  LOG,
  funds,
  uid,
  code,
  day,
} from '../api/roles.mjs'
function setup() {
  const rows = []
  function create(rs = []) {
    const subject = uid(),
      email = subject + '@example.invalid'
    const { me, changed } = connect(rows, { subject, email }, true)
    for (const x of changed) if (!rows.includes(x)) rows.push(x)
    if (rs.length)
      rows.push({
        id: uid(),
        e: 'prism',
        kind: 'Member',
        roles: rs,
        user: me.id,
        status: 'Active',
      })
    return me.id
  }
  const founder = create(),
    event = rows.find((x) => x.kind === 'Event')
  const as = (user, role) => workspace(rows, user, { role })
  return { rows, founder, event, create, as }
}
const file = {
  key: uid(),
  name: 'proof.pdf',
  size: 12,
  type: 'application/pdf',
}
const prefs = { school: 'school', phone: '123', preferences: 'first' }
test('every role has a dashboard with protected actions', () => {
  const { as, create } = setup()
  for (const r of roles) {
    const w = as(create([r]), r)
    assert.ok(w.view.pages['My profile'])
    assert.equal(!!w.view.pages.Tasks, r !== DEL)
    assert.equal(!!w.view.pages['Daily reports'], r !== DEL)
    if (r !== FIN) assert.throws(() => w.apply('reserve', {}), /unavailable/)
  }
})
test('registration, payment, allocation, committee paper isolation and date checks', () => {
  const { as, create, event, rows } = setup()
  event.status = 'Registrations open'
  event.fee = 10000
  rows.push({kind:'PaymentSetup',id:'ps',e:event.id,payee:'Test',upi:'test@fixture',file:{key:'testqr'},enabled:true})
  const u = create(),
    f = create([FIN]),
    d = create([DA]),
    h = create([BH]),
    chair = create([EB]),
    other = create([EB])
  const apply = (x, k, v = {}, upload) => as(x).apply(k, v, upload)
  apply(u, 'register', { ...prefs, amount: '100', tx: 'unique' }, file)
  const r = rows.find((x) => x.kind === 'Registration')
  assert.throws(
    () =>
      apply(
        create(),
        'register',
        { ...prefs, amount: '100', tx: 'UNIQUE' },
        file,
      ),
    /already/,
  )
  assert.throws(() => apply(d, 'approve:' + r.id))
  apply(f, 'approve:' + r.id)
  assert.throws(() => apply(f, 'approve:' + r.id))
  assert.equal(funds(rows, 'prism').income, 10000)
  apply(d, 'committee', { name: 'C', seats: '1' })
  const c = rows.find((x) => x.kind === 'Committee')
  apply(d, 'assign:' + r.id, { committee: c.id, portfolio: 'seat' })
  apply(h, 'assignEB', { committee: c.id, user: chair, position: 'Chair' })
  const paper = { title: 'paper', type: 'Position paper' },
    doc = { ...file, key: uid() }
  assert.throws(() => apply(u, 'paper', paper, doc))
  event.status = 'Event active'
  event.start = event.end = day()
  apply(u, 'paper', paper, doc)
  assert.ok(as(chair).files.has(doc.key))
  assert.ok(!as(other).files.has(doc.key))
  assert.ok(!as(chair).files.has(file.key))
  assert.ok(!as(chair).view.pages['Registration desk'])
  event.end = day(Date.now() - 86400000)
  assert.throws(() => apply(u, 'paper', paper, doc))
})
test('reserve is excluded, commitments and cash are separate', () => {
  const { as, create, rows } = setup(),
    f = create([FIN]),
    l = create([LOG]),
    s = create([SP])
  as(f).apply(
    'reserve',
    { name: 'fund', tx: 'A', amount: '100', date: day() },
    file,
  )
  as(s).apply('sponsor', {
    name: 'partner',
    amount: '25000',
    details: 'terms',
    contact: 'contact',
  })
  const p = rows.find((x) => x.kind === 'Sponsorship')
  as(s).apply('payment:' + p.id, { amount: '25000', tx: 'B' }, file)
  assert.equal(funds(rows, 'prism').available, 0)
  as(f).apply('approve:' + p.id, {})
  as(l).apply('expense', {
    title: 'goods',
    details: 'details',
    amount: '15000',
  })
  const x = rows.find((x) => x.kind === 'Expense')
  as(f).apply('approve:' + x.id, {})
  assert.equal(funds(rows, 'prism').available, 1000000)
  assert.equal(funds(rows, 'prism').cash, 2500000)
  as(f).apply('paid:' + x.id, {})
  assert.equal(funds(rows, 'prism').cash, 1000000)
})
test('CA reward reuses identity and adds zero income', () => {
  const { as, create, rows } = setup(),
    u = create([CA]),
    h = create([CH]),
    d = create([DA]),
    f = create([FIN]),
    m = rows.find((x) => x.user === u)
  for (let i = 0; i < 15; i++)
    rows.push({
      id: uid(),
      e: 'prism',
      kind: 'Registration',
      user: create(),
      ref: u,
      amount: 100,
      status: 'Approved',
    })
  as(h).apply('reward:' + m.id + ':15', { details: 'eligible' })
  as(d).apply('manual:CA reward', {
    ...prefs,
    email: rows.find((a) => a.id === u).email,
    name: 'member',
  })
  as(f).apply(
    'approve:' + rows.find((x) => x.kind === 'Registration' && x.user === u).id,
    {},
  )
  assert.deepEqual(m.roles, [CA, DEL])
  assert.equal(funds(rows, 'prism').income, 1500)
})
test('role switching, revocation and event isolation', () => {
  const { as, founder, create, rows } = setup(),
    u = create([CA, EB])
  assert.throws(() => as(u, FIN))
  assert.throws(() => workspace(rows, u, { event: uid() }))
  as(founder).apply('revoke:' + rows.find((x) => x.user === u).id, {})
  assert.throws(() => as(u, CA))
})
test('invitation acceptance, no profile leak, archived lock and reporting', () => {
  const { as, founder, rows, event } = setup(),
    email = uid() + '@example.invalid'
  as(founder).apply('invite', { email, name: 'invited', roles: [LOG] })
  const { me, changed } = connect(rows, { email, subject: uid() })
  for (const r of changed) if (!rows.includes(r)) rows.push(r)
  as(me.id).apply('profile', { name: 'staff', phone: 'private-number' })
  assert.ok(!JSON.stringify(as(founder).view).includes('private-number'))
  const time = Date.parse('2027-02-01T15:30:00Z')
  assert.ok(workspace(rows, me.id, {}, time).view.alerts.length)
  workspace(rows, me.id, {}, time).apply('report', {
    done: 'complete',
    plan: 'next',
  })
  assert.equal(workspace(rows, me.id, {}, time).view.alerts.length, 0)
  event.status = 'Archived'
  assert.throws(() => as(me.id).apply('expense', { amount: '10' }))
})
test('transfer moves approved balance exactly once within event pair', () => {
  const { as, founder, create, rows } = setup(),
    f = create([FIN])
  rows.push({
    id: uid(),
    kind: 'Registration',
    status: 'Approved',
    amount: 10000,
    e: 'prism',
    user: create(),
  })
  as(founder).apply('createEvent', {
    name: 'event',
    slug: 'test',
    fee: '0',
    ca: 'Closed',
    status: 'Draft',
  })
  const to = rows.find((x) => x.slug === 'TEST').id
  as(founder).apply('transfer', { amount: '30', to })
  const k = 'approve:' + rows.find((x) => x.kind === 'Transfer').id
  as(f).apply(k)
  assert.equal(funds(rows, to).available, 3000)
  assert.equal(funds(rows, 'prism').available, 7000)
  assert.throws(() => as(f).apply(k))
})
test('unpublished and expired art never enters delegate responses', () => {
  const { as, create, rows } = setup(),
    u = create([DEL]),
    id = uid()
  assert.ok(!as(u).view.pages.Partners)
  rows.push({ id, kind: 'Sponsorship', e: 'prism', status: 'Approved' })
  const p = {
    id: uid(),
    kind: 'Promotion',
    sponsor: id,
    e: 'prism',
    status: 'Draft',
    file,
  }
  rows.push(p)
  assert.ok(!as(u).files.has(file.key))
  p.status = 'Published'
  assert.ok(as(u).files.has(file.key))
  p.end = day(Date.now() - 86400000)
  assert.ok(!as(u).files.has(file.key))
})

test('paid registration needs founder approval and stays closed on staging',()=>{
  const {as,create,event,founder,rows}=setup()
  const guest=create(), finance=create([FIN])
  event.status='Registrations open'
  event.fee=10000
  const admin=()=>as(founder,'Founder')
  const form=()=>as(guest).view.pages['My registration']
  const qr={...file,key:'fixtureqr',type:'image/png'}
  const details={upi:'demo@fixture',payee:'Example'}
  assert.equal(form().payment.accepting,false)
  assert.throws(()=>as(guest).apply('register',prefs,file),/unavailable/)
  assert.throws(()=>as(finance).apply('paymentSetup',details,qr),/unavailable/)
  assert.throws(()=>admin().apply('paymentSetup',{...details,upi:'bad'},qr),/valid UPI/)
  admin().apply('paymentSetup',details,qr)
  assert(!as(guest).files.has(qr.key))
  assert.throws(()=>admin().apply('enableUPI',{confirm:'other@fixture'}),/must match/)
  admin().apply('enableUPI',{confirm:details.upi})
  assert.equal(form().payment.upi,details.upi)
  assert(as(guest).files.has(qr.key))
  const staged=workspace(rows,guest,{},Date.now(),true)
  assert(!staged.files.has(qr.key))
  assert(!JSON.stringify(staged.view).includes(details.upi))
  admin().apply('pauseUPI',{})
  assert.equal(form().payment.accepting,false)
  event.fee=0
  assert(form().buttons.some(b=>b.key==='register'))
  assert(!form().payment)
})

test('Secretariat manages the public directory independently of accounts', async()=>{
  const {seedProfiles}=await import('../api/website.mjs')
  const {readFile}=await import('node:fs/promises')
  const seed=seedProfiles(await readFile(new URL('../../public/team/roster.js',import.meta.url),'utf8'))
  const {rows,create,as}=setup()
  const president=create(['President'])
  const open=()=>workspace(rows,president,{role:'President'},Date.now(),true,seed)
  assert.equal(open().view.pages['Website team'].rows.length,seed.length)
  assert.equal(open().view.pages['Fundraiser settings'],undefined)
  const profile={name:'Test',role:'Test position',group:'usg',trim:'Keep',visibility:'Published'}
  for(const role of ['Advisor I',CA,FIN,DEL]){
    const w=as(create([role]),role)
    assert.equal(w.view.pages['Website team'],undefined)
    assert.throws(()=>w.apply('teamAdd',profile))
  }
  assert.throws(()=>open().apply('teamAdd',{...profile,instagram:'https://instagram.com.example.org/test'}))
  const changes=open().apply('teamAdd',profile,{...file,type:'image/webp'})
  assert.deepEqual(changes.map(x=>x.kind),['PublicAsset','TeamDirectory','Audit'])
  const list=()=>rows.find(x=>x.kind==='TeamDirectory').profiles
  assert.equal(list().at(-1).image,'/media/'+file.key+'.webp')
  assert.deepEqual(list().slice(0,-1),seed)
  open().apply('teamEdit:'+seed.length,{...profile,group:'ca'})
  assert.equal(list().at(-1).role,'Campus Ambassador')
  assert.ok(list().at(-1).image)
  open().apply('toggleProfile:'+seed.length,{})
  assert.equal(list().at(-1).hidden,true)
})
test('Founder donation setup stays separate from registration and pending gifts',()=>{
  const {rows,founder,as,create}=setup()
  const open=()=>as(founder,'Founder')
  const upload={...file,type:'image/png'}
  open().apply('campaignPoster',{goal:'500'},upload)
  open().apply('campaignQR',{upi:'demo@example',payee:'Test'}, {...upload,key:uid()})
  const campaign=rows.find(x=>x.kind==='Campaign')
  assert.equal(campaign.goal,50000)
  assert.equal(campaign.open,false)
  assert.throws(()=>open().apply('openCampaign',{confirm:'wrong'}))
  open().apply('openCampaign',{confirm:campaign.upi})
  assert.equal(campaign.open,true)
  assert.ok(!rows.some(x=>x.kind==='PaymentSetup'))
  open().apply('closeCampaign',{})
  assert.equal(campaign.open,false)
  const gift={kind:'Fundraising',id:uid(),e:'prism',name:'Test',status:'Pending',amount:20000,reference:'EXAMPLE123',file:{...upload,key:uid()}}
  rows.push(gift)
  assert.equal(funds(rows,'prism').reserve,0)
  assert.equal(as(create([CA]),CA).files.has(gift.file.key),false)
  assert.throws(()=>open().apply('verifyGift:'+gift.id,{reference:'wrong'}))
  open().apply('verifyGift:'+gift.id,{reference:gift.reference})
  assert.equal(funds(rows,'prism').reserve,20000)
  assert.equal(funds(rows,'prism').income,0)
})

test('CA role can update assigned tasks and report work but cannot create or delegate', () => {
  const { as, create, founder } = setup()
  const member = create([CA, CH]), other = create([CA])
  const input = { title: 'Outreach', details: 'Share the poster', priority: 'Normal', due: day(), ids: [member] }
  const ca = () => as(member, CA)
  assert.equal(ca().view.pages.Tasks.buttons.some(b => b.key === 'task'), false)
  for (const id of [member, other])
    assert.throws(() => ca().apply('task', { ...input, ids: [id] }), /unavailable/)
  const delegated = as(member, CH).apply('task', { ...input, ids: [other] })[0]
  const assigned = as(founder).apply('task', input)[0]
  assert.equal(ca().view.pages.Tasks.rows.length, 1)
  const update = { status: 'In progress', progress: '50', comment: 'Shared' }
  assert.throws(() => ca().apply('update:' + delegated.id, update), /unavailable/)
  ca().apply('update:' + assigned.id, update)
  assert.equal(assigned.progress, 50)
  assert.equal(assigned.status, 'In progress')
  assert.match(assigned.comments[0], /Shared/)
  const report = ca().apply('report', { done: 'Shared', plan: 'Follow up', task: assigned.id })[0]
  assert.equal(report.task, assigned.id)
  assert.equal(report.role, CA)
})

test('new events need independent Founder publication, including after fee or QR changes',()=>{
  const {rows,founder,create,event}=setup()
  const guest=create()
  const values={name:'Second',slug:'NEXT',fee:'299',ca:'Closed',status:'Registrations open',registrationPublished:true}
  const open=(id,user=founder,now=Date.now())=>workspace(rows,user,{event:id},now,true,undefined,true)
  open(event.id).apply('createEvent',values)
  const next=rows.find(x=>x.kind==='Event' && x.slug==='NEXT')
  const admin=()=>open(next.id)
  const visitor=()=>open(next.id,guest)
  const panel=()=>admin().view.pages['Event settings']
  assert.equal(next.registrationPublished,false)
  assert.equal(panel().rows[0].status,'Registration closed')
  assert.throws(()=>admin().apply('publishRegistration',{confirm:'NEXT'}),/unavailable/)
  const approve=()=>admin().apply('enableUPI',{confirm:'demo@fixture'})
  const setupQR=()=>admin().apply('paymentSetup',{upi:'demo@fixture',payee:'Example'},{...file,key:'fixtureqr',type:'image/png'})
  setupQR()
  approve()
  assert(!visitor().registrationOpen)
  assert(!visitor().files.has('fixtureqr'))
  assert.throws(()=>visitor().apply('publishRegistration',{confirm:'NEXT'}),/unavailable/)
  assert.throws(()=>admin().apply('publishRegistration',{confirm:'OTHER'}),/short code/)
  const publish=()=>admin().apply('publishRegistration',{confirm:'NEXT'})
  publish()
  assert(visitor().registrationOpen)
  assert(visitor().files.has('fixtureqr'))
  assert.equal(panel().rows[0].status,'Registrations open')
  assert(!event.registrationPublished)
  setupQR()
  approve()
  assert(!visitor().registrationOpen)
  publish()
  admin().apply('pauseUPI',{})
  approve()
  assert(!visitor().registrationOpen)
  publish()
  admin().apply('event',{...values,fee:'0',opens:day(),closes:day()})
  assert(!visitor().registrationOpen)
  publish()
  assert(visitor().registrationOpen)
  assert(!visitor().files.has('fixtureqr'))
  for(const offset of [-86400000,86400000])
    assert(!open(next.id,guest,Date.now()+offset).registrationOpen)
  admin().apply('pauseRegistration',{})
  assert(!visitor().registrationOpen)
})

test('profile confirmation replaces email aliases and limits mobile access to the event Secretariat',()=>{
  const {as,create,founder,rows}=setup()
  const id=create([LOG]),other=create([CA])
  const prompt=()=>as(id).view.onboarding
  assert.equal(prompt().fields[0].value,'')
  assert.throws(()=>as(id).apply('confirmProfile',{name:'Person',phone:'bad'}),/digits/)
  as(id).apply('confirmProfile',{name:'Example Person',phone:'+91 90000 00000'})
  assert(!prompt())
  assert.equal(as(id).view.me,'Example Person')
  assert(JSON.stringify(as(founder).view.pages.Members).includes('+919000000000'))
  assert(!JSON.stringify(as(other).view).includes('+919000000000'))
  assert.throws(()=>as(id).apply('profile',{name:'Example Person',phone:''}),/Mobile/)
  rows.find(r=>r.user===id && r.kind==='Member').status='Suspended'
  assert(!JSON.stringify(as(founder).view.pages.Members).includes('+919000000000'))
})

test('forms are scoped, locked during publication and preserve historical labels',()=>{
  const {as,founder,event,create,rows}=setup()
  const guest=create(),staff=create([CA]),admin=()=>as(founder)
  const list=[
    {label:'Council',type:'select',required:true,options:['A','B']},
    {label:'Portfolio',type:'radio',required:true,options:['C','D']},
    {label:'Days',type:'multi',required:true,options:['Sat','Sun']},
    {label:'Accept terms',type:'consent',required:true},
    {label:'Notes',type:'textarea',required:false},
    {label:'Year',type:'text',required:false},
  ]
  const form=questions=>({questions:JSON.stringify(questions)})
  assert.throws(()=>as(staff).apply('registrationForm',form(list)),/unavailable/)
  assert.throws(()=>admin().apply('registrationForm',form([{...list[0],options:['A','a']}])),/distinct/)
  admin().apply('registrationForm',form(list))
  const version=event.formVersion
  admin().apply('createEvent',{name:'Other',slug:'OTHER',status:'Draft',fee:'0',ca:'Closed'})
  const next=rows.find(r=>r.slug==='OTHER')
  const another=()=>workspace(rows,founder,{event:next.id})
  const source=another().view.pages['Event settings'].buttons.find(b=>b.builder).builder.sources[0]
  assert.deepEqual(source.questions,list)
  another().apply('registrationForm',form(source.questions))
  assert.notEqual(next.formVersion,version)
  event.status='Registrations open'
  event.fee=0
  assert.throws(()=>admin().apply('registrationForm',form([])),/Pause/)
  const submit=patch=>as(guest).apply('register',{school:'Example',phone:'123',formVersion:version,
    question0:'A',question1:'D',question2:['Sat'],question3:'Agreed',...patch})
  assert.throws(()=>submit({formVersion:'old'}),/changed/)
  assert.throws(()=>submit({question0:'invalid'}),/valid/)
  assert.throws(()=>submit({question1:'invalid'}),/valid/)
  assert.throws(()=>submit({question2:[]}),/Days/)
  assert.throws(()=>submit({question3:null}),/terms/)
  submit({})
  event.status='Registrations closed'
  admin().apply('registrationForm',form([]))
  assert.equal(next.registrationForm.length,6)
  assert.equal(admin().view.pages.Registrations.rows[0].details['1. Council'],'A')
})

test('long committee agendas survive editing and delegate selection without truncation',()=>{
  const {as,founder,create,event}=setup()
  const guest=create()
  const save=options=>as(founder).apply('registrationForm',{questions:JSON.stringify(
    ['select','radio','multi'].map(type=>({label:'Committee',type,options,required:true})))})
  const agenda='A'.repeat(1000)
  assert.throws(()=>save(['Other',agenda+'x']),/Question 1, option 2 has 1001/)
  save([agenda,'Other'])
  event.status='Registrations open'
  event.fee=0
  as(guest).apply('register',{school:'Example',phone:'123',formVersion:event.formVersion,
    question0:agenda,question1:agenda,question2:[agenda]})
  const details=as(founder).view.pages.Registrations.rows[0].details
  for(const i of [1,2,3]) assert.equal(details[i+'. Committee'],agenda)
})

test('one approval notice per recipient and participation only after valid allotment',()=>{
  const {create,as,rows,event}=setup()
  event.status='Registrations open'
  event.fee=0
  const user=create(), finance=create([FIN]), desk=create([DA])
  const issue=id=>as(desk).apply('issue:Delegate participation',{user:id})
  const notices=id=>rows.filter(r=>r.kind==='Notice' && r.to===id && r.title==='Registration approved').length
  as(user).apply('register',prefs)
  const reg=rows.find(r=>r.kind==='Registration')
  as(finance).apply('approve:'+reg.id,{})
  assert.equal(notices(user),1)
  assert.throws(()=>issue(user),/valid/)
  as(desk).apply('committee',{name:'Council',seats:'2'})
  const c=rows.find(r=>r.kind==='Committee')
  as(desk).apply('assign:'+reg.id,{committee:c.id,portfolio:'India'})
  reg.status='Rejected'
  assert.throws(()=>issue(user),/valid/)
  reg.status='Approved'
  issue(user)
  assert.equal(as(user).view.pages.Documents.rows[0].title,'Delegate participation')
  assert.throws(()=>issue(user),/Already issued/)
  as(desk).apply('manual:Complimentary',{...prefs,name:'Guest',email:'guest@example.invalid',reason:'Waiver'})
  const manual=rows.findLast(r=>r.kind==='Registration')
  as(finance).apply('approve:'+manual.id,{})
  assert.equal(notices(manual.user),1)
  assert.equal(notices(desk),1)
})

test('public preview, published copy and CA upload are separate from registration and identity',()=>{
  const {rows,create,event,as}=setup()
  const secretary=create(['President'])
  const edit=()=>workspace(rows,secretary,{role:'President'},Date.now(),true,[],true)
  event.registrationPublished=true
  const fields='[["Venue","Online"]]'
  edit().apply('sealCopy',{sealTitle:'Coming soon',sealFields:fields})
  edit().apply('pageCopy',{pageTitle:'New event',pageFields:fields})
  edit().apply('directoryCopy',{directoryTitle:'Our editions'})
  assert.equal(event.sealTitle,'Coming soon')
  assert.equal(event.pageTitle,'New event')
  assert.equal(event.directoryTitle,'Our editions')
  assert.equal(event.registrationPublished,true)
  assert.throws(()=>edit().apply('pageCopy',{pageFields:'[["malformed"]]'}))
  const visitor=as(create([DEL]),DEL)
  assert.throws(()=>visitor.apply('sealCopy',{}))
  assert.throws(()=>visitor.apply('caAdd',{}))
  const changes=edit().apply('caAdd',{name:'Sample',visibility:'Published',bio:'ignored',instagram:'ignored'},{...file,type:'image/webp'})
  assert.deepEqual(changes.find(x=>x.kind==='TeamDirectory').profiles[0],{
    name:'Sample',role:'Campus Ambassador',group:'ca',image:'/media/'+file.key+'.webp',hidden:false
  })
})

test('Website team orders complete sections and members without changing visibility or access',()=>{
  const {rows,create,as}=setup()
  const editor=create(['President'])
  const seed=['Alpha','Beta','Zed','Amy','Advisor'].map((name,i)=>({
    name,group:['secretariat','secretariat','ca','ca','advisory'][i],
    role:'Member',hidden:i===1,image:'/media/'+i+'.webp'
  }))
  const view=()=>workspace(rows,editor,{role:'President'},Date.now(),true,seed)
  const directory=()=>view().view.pages['Website team'].buttons.find(b=>b.key==='teamOrder').directory
  assert.deepEqual(directory().members.ca,[3,2])
  const sections=['usg','advisory','secretariat']
  const members={usg:[],advisory:[4],secretariat:[1,0],ca:[2,3]}
  const save=(m,s=sections)=>view().apply('teamOrder',{order:JSON.stringify({sections:s,members:m})})
  assert.throws(()=>as(create([CA]),CA).apply('teamOrder',{}),/unavailable/)
  assert.throws(()=>save(members,['usg','usg','secretariat']))
  for(const ca of [[2,2],[2],[2,0],[2,8],['2',3]]) assert.throws(()=>save({...members,ca}))
  assert.deepEqual(save(members).map(x=>x.kind),['TeamDirectory','Audit'])
  assert.deepEqual(directory().sections,sections)
  const profiles=()=>rows.find(x=>x.kind==='TeamDirectory').profiles
  assert.deepEqual(profiles().map(({sectionRank,...m})=>m),[4,1,0,2,3].map(i=>seed[i]))
  assert.deepEqual(profiles().map(m=>m.sectionRank),[1,2,2,3,3])
  view().apply('teamAdd',{name:'New',role:'Test',group:'usg',trim:'Keep',visibility:'Published'})
  assert.equal(profiles().at(-1).sectionRank,0)
  assert.deepEqual(directory().members.ca.map(i=>profiles()[i].name),['Zed','Amy'])
})

test('report popups are once per role and IST date, from 18:00 until midnight', () => {
  const {rows, create, event} = setup()
  const user = create([LOG, CA])
  const at = (time, role = LOG) => workspace(rows, user, {role}, Date.parse(time + '+05:30'))
  assert.deepEqual(at('2027-01-02T17:59:59').view.popups, [])
  const evening = at('2027-01-02T18:00:00')
  assert.equal(evening.view.popups[0].page, 'Daily reports')
  const claim = {ids: evening.view.popups.map(x => x.id)}
  evening.apply('claimPopups', claim)
  assert.deepEqual(at('2027-01-02T23:59:59').view.popups, [])
  assert.throws(() => at('2027-01-02T20:00').apply('claimPopups', claim))
  assert.equal(at('2027-01-02T23:59:59', CA).view.popups.length, 1)
  assert.deepEqual(at('2027-01-03T00:00').view.popups, [])
  assert.equal(at('2027-01-03T18:00').view.popups.length, 1)
  at('2027-01-03T18:01').apply('report', {done:'Done',plan:'Next'})
  assert.deepEqual(at('2027-01-03T20:00').view.popups, [])
  event.status = 'Archived'
  assert.deepEqual(at('2027-01-04T19:00').view.popups, [])
})

test('meeting popups follow participants across roles and ignore past or recorded meetings', () => {
  const {rows, founder, create} = setup()
  const member = create([CA, LOG]), other = create([CA])
  const at = (id,role) => workspace(rows,id,{role},Date.parse('2027-01-02T10:00+05:30'))
  const publish = day => at(founder).apply('meeting',{title:'Briefing',day,ids:[member]})[0]
  publish('2027-01-01')
  publish('2027-01-02').present = []
  publish('2027-01-03')
  assert.deepEqual(at(other).view.popups, [])
  const first = at(member)
  assert.equal(first.view.popups.length,1)
  first.apply('claimPopups',{ids:first.view.popups.map(x=>x.id)})
  assert.deepEqual(at(member,LOG).view.popups, [])
  publish('2027-01-04')
  assert.equal(at(member).view.popups.length,1)
})

test('delegate receipts are individual and leave unread notices in the inbox', () => {
  const {as, founder, create} = setup()
  const a = create([DEL]), b = create([DEL])
  for (const to of ['All',DEL,a,LOG])
    as(founder).apply('announce',{title:'Update',details:'Please review',to})
  const first = as(a)
  assert.equal(first.view.popups.length,3)
  assert.throws(()=>as(a).apply('claimPopups',{ids:['notice:invalid']}))
  first.apply('claimPopups',{ids:first.view.popups.map(x=>x.id)})
  assert.equal(as(a).view.popups.length,0)
  assert.equal(as(a).view.unread,3)
  assert.equal(as(b).view.popups.length,2)
  as(founder).apply('announce',{title:'Another update',details:'New',to:a})
  assert.equal(as(a).view.popups.length,1)
})

test('registration desks count people instead of committee previews', () => {
  const {rows, event, founder, create, as} = setup()
  event.status='Registrations open'
  const applicant = create(), guest = create(), desk = create([DA]), finance = create([FIN])
  for (let i=0;i<5;i++) as(desk).apply('committee',{name:'Committee '+i,seats:'30'})
  as(applicant).apply('register',prefs)
  for(const id of [desk,finance,founder]) {
    const list=as(id).view.pages.Registrations.rows
    assert.equal(list.length,1)
    assert.equal(list[0].details.Preferences,prefs.preferences)
  }
  assert.equal(as(desk).view.pages.Committees.rows.length,5)
  assert.equal(as(guest).view.pages['My registration'].rows.length,5)
})
