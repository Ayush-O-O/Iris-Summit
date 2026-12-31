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
