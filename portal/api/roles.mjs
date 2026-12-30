export const secret = [
  'Founder',
  'President',
  'Vice President',
  'Secretary-General',
  'Director-General I',
  'Director-General II',
  'Advisor I',
  'Advisor II',
]
export const [
  DA,
  CH,
  BH,
  PR,
  OUT,
  SP,
  ART,
  IT,
  LOG,
  OPS,
  HOS,
  FIN,
  CA,
  EB,
  DEL,
] = [
  'Delegate Affairs',
  'CA Head',
  'EB Head',
  'Media & Public Relations',
  'Outreach',
  'Sponsorship',
  'Creative & Graphic Design',
  'Technical & Digital Operations',
  'Logistics',
  'Operations',
  'Hospitality',
  'Finance',
  'Campus Ambassador',
  'Executive Board',
  'Delegate',
]
export const departments = [
    DA,
    CH,
    BH,
    PR,
    OUT,
    SP,
    ART,
    IT,
    LOG,
    OPS,
    HOS,
    FIN,
  ],
  roles = [...secret, ...departments, CA, EB, DEL]
export const desks = {
  [PR]: ['Content calendar', 'Press release', 'Social post', 'CA spotlight'],
  [OUT]: ['Institution', 'Follow-up', 'Communication', 'Partnership'],
  [ART]: ['Design request', 'Artwork', 'Approval', 'Asset'],
  [LOG]: ['Procurement', 'Vendor', 'Inventory', 'Venue'],
  [OPS]: ['Schedule', 'Event coordination', 'Checklist', 'Incident'],
  [HOS]: ['Guest', 'Reception', 'Refreshments', 'Transport'],
  [IT]: [
    'Incident',
    'Support ticket',
    'Deployment',
    'Backup',
    'Quota',
    'Service check',
  ],
}
export const phases = [
  'Draft',
  'Published',
  'Registrations open',
  'Registrations closed',
  'Event active',
  'Event finished',
  'Archived',
]
export const uid = () => crypto.randomUUID()
export const code = (prefix, id) =>
  'IRIS-' + prefix + '-' + id.replaceAll('-', '').slice(0, 12).toUpperCase()
export const day = (t = Date.now()) =>
  new Date(t + 19800000).toISOString().slice(0, 10)
export function need(ok, msg = 'Access denied', status = 403) {
  if (!ok) throw Object.assign(new Error(msg), { status })
}
export const check = (ok, msg) => need(ok, msg, 422)
export const rupee = (n) =>
  '₹' + (n / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })
export const amount = (n) => Math.round(Number(n) * 100)
export const isStaff = (r) => roles.includes(r) && r !== DEL
export const isOC = (r) => secret.includes(r) || departments.includes(r)
export function funds(rows, e) {
  let income = 0,
    reserve = 0,
    committed = 0,
    paid = 0,
    carried = 0
  for (const r of rows) {
    if (r.status !== 'Approved' && r.status !== 'Paid') continue
    if (r.kind === 'Transfer' && r.to === e) carried += r.amount
    if (r.e !== e) continue
    if (r.kind === 'Transfer') carried -= r.amount
    if (r.kind === 'Registration' || r.kind === 'Sponsorship')
      income += r.amount
    if (r.kind === 'Fundraising') reserve += r.amount
    if (r.kind === 'Expense') {
      committed += r.amount
      if (r.status === 'Paid') paid += r.amount
    }
  }
  return {
    income,
    reserve,
    committed,
    paid,
    carried,
    available: income + carried - committed,
    cash: income + carried - paid,
  }
}
