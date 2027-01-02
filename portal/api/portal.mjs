import {questions, parseQuestions, questionFields} from './registration-form.mjs'
import {website} from './website.mjs'
import {titles, wording, validateLayout} from './designs.mjs'
import {
  secret,
  roles,
  departments,
  desks,
  phases,
  DA,
  CH,
  BH,
  SP,
  IT,
  LOG,
  OPS,
  HOS,
  FIN,
  CA,
  EB,
  DEL,
  uid,
  code,
  day,
  need,
  check,
  rupee,
  amount,
  isStaff,
  isOC,
  funds,
} from './roles.mjs'
import { mailLabel, startMail } from './invitations.mjs'
const date = (t) =>
  new Date(t).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
export function workspace(rows, user, scope = {}, now = Date.now(), staging = false, seed, managed = false) {
  const index = new Map(rows.map((x) => [x.id, x])),
    by = (id) => index.get(id),
    me = by(user),
    today = day(now),
    hour = new Date(now + 19800000).getUTCHours()
  need(me?.kind === 'User' && me.status === 'Active')
  const my = rows.filter(
    (r) => r.kind === 'Member' && r.user === user && r.status === 'Active',
  )
  const events = rows
    .filter(
      (r) =>
        r.kind === 'Event' &&
        (my.some((m) => m.e === r.id) ||
          !['Draft', 'Archived'].includes(r.status)),
    )
    .map((r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      roles: my.find((m) => m.e === r.id)?.roles || [],
      start: r.start,
      end: r.end,
      venue: r.venue,
      description: r.description,
      fee: r.fee,
    }))
  const ev =
    events.find((t) => t.id === scope.event) ||
    events.find((t) => t.roles.length) ||
    events[0]
  const e = ev?.id,
    event = by(e) || {},
    role = scope.role || ev?.roles[0] || 'Visitor'
  need(
    (!scope.event || scope.event === e) &&
      (role === 'Visitor' || ev.roles.includes(role)),
  )
  const sec = secret.includes(role),
    oc = isOC(role),
    staff = isStaff(role),
    fin = role === FIN,
    da = role === DA,
    ca = role === CA,
    ch = role === CH,
    bh = role === BH,
    tech = role === IT,
    del = role === DEL,
    eb = role === EB,
    sp = role === SP
  const ended = event.status === 'Event finished',
    active =
      event.status === 'Event active' &&
      event.start <= today &&
      today <= event.end
  const items = (k) => rows.filter((r) => r.e === e && r.kind === k),
    members = items('Member').filter(
      (m) => m.status === 'Active' && by(m.user)?.status === 'Active',
    )
  const mine = members.find((m) => m.user === user),
    name = (id) => by(id)?.name || 'Former member'
  const label = (id) => name(id) + ' · ' + (by(id)?.login || ''),
    opts = (a, f = (x) => x.name) => a.map((x) => [x.id, f(x)])
  const people = (a) => a.map((m) => [m.user, label(m.user)]),
    staffers = members.filter((m) => m.roles.some(isStaff))
  const idFor = (m, r) =>
    code(
      (event.slug || 'EVENT') +
        '-' +
        (r === CA ? 'CA' : r === EB ? 'EB' : r === DEL ? 'DEL' : 'OC'),
      m.id,
    )
  const changes = new Map(),
    pages = {},
    actions = new Map(),
    files = new Map(),
    metrics = [],
    alerts = [],
    links = []
  const put = (r) => {
    if (!by(r.id)) {
      rows.push(r)
      index.set(r.id, r)
    }
    changes.set(r.id, r)
    return r
  }
  const add = (kind, v) =>
    put({ kind, id: uid(), e, actor: user, at: now, ...v })
  const edit = (r, v) => put(Object.assign(r, v, { updated: now }))
  const notice = (to, title, target = e) =>
    add('Notice', { to, title, e: target })
  const join = (u, rs, target = e) => {
    const m = rows.find(
      (x) => x.kind === 'Member' && x.user === u && x.e === target,
    )
    check(
      !m || m.status === 'Active',
      'Membership is suspended. Contact Secretariat.',
    )
    if (m) edit(m, { roles: [...new Set([...m.roles, ...rs])] })
    else add('Member', { user: u, roles: rs, status: 'Active', e: target })
    notice(u, 'Membership updated · ' + rs.join(', '), target)
  }
  const page = (title, hint = '') =>
    (pages[title] ??= { title, hint, rows: [], buttons: [] })
  const row = (p, title, meta = '', status = '', details = {}, file, staged = false) => {
    let r = { title, meta, status, details, buttons: [] }
    p.rows.push(r)
    if (file) {
      files.set(file.key, staged ? {...file, staged:true} : file)
      r.file = file
    }
    return r
  }
  const field = (key, label, type = 'text', value = '', optional = false) => ({
    key,
    label,
    type,
    value,
    optional,
  })
  const F = field,
    O = (k, l, t, v) => F(k, l, t, v, true),
    file = (label = 'Attachment', optional = true, type = 'file') =>
      F('file', label, type, '', optional)
  const text = F('title', 'Title'),
    desc = F('details', 'Details', 'textarea'),
    email = F('email', 'Email', 'email'),
    person = F('name', 'Full name'),
    amt = F('amount', 'Amount (₹)', 'money'),
    proof = file('Payment evidence · image or PDF up to 5 MB', false, 'proof'),
    tx = F('tx', 'Transaction ID')
  const act = (target, key, title, fields, fn, danger = false) => {
    if (
      event.status === 'Archived' &&
      ![
        'profile',
        'confirmProfile',
        'createEvent',
        'directoryCopy',
        'event',
        'read',
        'ticket',
        'memberCopy',
      ].includes(key.split(':')[0])
    )
      return
    const spec = { key, title, fields, danger }
    target.buttons.push(spec)
    actions.set(key, { spec, fn })
  }
  function apply(key, input, upload) {
    const a = actions.get(key)
    need(a, 'Action unavailable for this role or event. Refresh and try again.')
    const v = {}
    for (const f of a.spec.fields) {
      let x = f.key === 'file' ? upload : input[f.key]
      if (typeof x === 'string') x = x.trim()
      if (
        !x?.length &&
        f.key !== 'file' &&
        !Array.isArray(x) &&
        typeof x !== 'number'
      )
        x = ''
      if (x === '' || x == null || (Array.isArray(x) && !x.length)) {
        check(f.optional, 'Enter ' + f.label)
        v[f.key] = f.type?.multi ? [] : ''
        continue
      }
      if (f.key === 'file') {
        check(
          x.size <= (f.type === 'resource' ? 15 : 5) * 1024 ** 2,
          'File exceeds size limit',
        )
        if (f.type === 'proof')
          check(['image/png','image/jpeg','image/webp','application/pdf'].includes(x.type), 'Select a payment screenshot or PDF.')
        if (f.type === 'image')
          check(x.type.startsWith('image/'), 'Select an image')
        if (['paper', 'resource'].includes(f.type))
          check(
            x.type.includes('pdf') || x.type.includes('wordprocessingml'),
            'Select PDF or DOCX',
          )
        v.file = x
        continue
      }
      if (f.type === 'formDefinition') {
        check(typeof x === 'string' && x.length <= 100000, 'Shorten the form.')
        v[f.key] = parseQuestions(x)
        continue
      }
      if (f.type.multi) check(Array.isArray(x) && x.length <= f.type.multi.length &&
        new Set(x).size === x.length, 'Select distinct options.')
      const options = f.type.multi || f.type.radio || (f.type.consent ? ['Agreed'] : f.type)
      if (Array.isArray(options)) {
        const vals = f.type.multi ? x : [x]
        check(
          Array.isArray(vals) &&
            vals.every((t) =>
              options.some((o) => (Array.isArray(o) ? o[0] : o) === t),
            ),
          'Choose a valid ' + f.label,
        )
        v[f.key] = f.type.multi ? [...new Set(x)] : x
        continue
      }
      check(
        typeof x === 'string' &&
          x.length <= (f.type === 'textarea' ? 6000 : 240),
        'Invalid ' + f.label,
      )
      if (f.type === 'date')
        check(
          /^\d{4}-\d\d-\d\d$/.test(x) &&
            Number.isFinite(Date.parse(x)) &&
            new Date(x).toISOString().startsWith(x),
          'Invalid date',
        )
      if (f.type === 'email') {
        x = x.toLowerCase()
        check(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x), 'Enter a valid email')
      }
      if (f.type === 'url')
        check(/^https:\/\/[^\s]+$/i.test(x), 'Use an HTTPS link')
      if (f.type === 'money') {
        check(/^\d{1,9}(\.\d{1,2})?$/.test(x), 'Invalid amount')
        x = amount(x)
      }
      if (f.type === 'number') {
        check(/^\d{1,5}$/.test(x), 'Enter a whole number')
        x = Number(x)
      }
      v[f.key] = x
    }
    a.fn(v)
    add('Audit', {
      action: a.spec.title,
      role,
      target: key.split(':')[1] || [...changes.keys()][0],
      affected: [...changes.keys()],
    })
    return [...changes.values()]
  }
  const metric = (t, v, h) => metrics.push({ t, v, h })
  const destination = items('PaymentSetup')[0]
  const configured = !!(destination?.upi && destination.payee && destination.file?.key)
  // Payment approval and publication are separate decisions for each event.
  const blocker =
    staging && !managed ? 'Public registration is disabled in this environment.' :
    event.status !== 'Registrations open' ? 'Set the event stage to “Registrations open” first.' :
    event.opens && today < event.opens ? 'Registration starts on ' + event.opens + ' IST.' :
    event.closes && today > event.closes ? 'Registration ended on ' + event.closes + ' IST.' :
    !Number.isSafeInteger(event.fee) || event.fee < 0 ? 'Set a valid event fee.' :
    event.fee && !configured ? 'Set up UPI for this event.' :
    event.fee && !destination.enabled ? 'Approve the UPI details for this event.' : ''
  const published = event.registrationPublished === true
  const windowOpen = !blocker && (!managed || published)
  const accepting = windowOpen && event.fee > 0
  const registrationHint = windowOpen ? 'Registration is open.' :
    'Registration is closed. ' + (blocker || 'The Founder can publish registration in Event settings.')
  const displayStage = x => x.status !== 'Registrations open' ? x.status :
    x.id === e ? (windowOpen ? 'Registrations open' : 'Registration closed') :
    managed && by(x.id).registrationPublished !== true ? 'Registration closed' : 'Select to check registration'
  const all = page(
    'All events',
    'Choose an edition to view your roles or apply.',
  )
  for (const x of events) {
    const r = row(
      all,
      x.name,
      x.roles.join(' · ') || x.venue,
      displayStage(x),
      {
        Dates: x.start && x.start + ' – ' + x.end,
        Description: x.description,
        Fee: rupee(x.fee || 0),
      },
      by(x.id).file,
    )
    r.event = x.id
  }
  const profile = page(
    'My profile',
    'Your event Secretariat can use your confirmed mobile number to contact you about the event.',
  )
  const own = row(
    profile,
    me.name,
    me.email,
    me.login,
    { Phone: me.phone, Institution: me.school },
    me.file, true,
  )
  act(
    own,
    'profile',
    'Edit profile',
    [
      F('name', 'Full name', 'text', me.name),
      (me.contactConfirmed ? F : O)('phone', 'Mobile number', 'tel', me.phone),
      O('school', 'Institution', 'text', me.school),
      file('Profile photo · centre square crop', true, 'image'),
    ],
    (v) => edit(me, { ...(me.contactConfirmed ? contact(v) : v), file: v.file || me.file }),
  )
  const generatedName = !me.name || me.name.toLowerCase() === (me.email || '').split('@')[0].toLowerCase()
  const validMobile = phone => /^\+?[1-9]\d{7,14}$/.test(phone || '')
  function contact(v) {
    v.phone = v.phone.replace(/[ ()-]/g,'')
    check(validMobile(v.phone), 'Enter 8–15 digits, including the country code if needed.')
    check(v.name.length<=100 && /\p{L}/u.test(v.name) && !/[<>@]/.test(v.name), 'Enter your full name.')
    return {...v,contactConfirmed:true}
  }
  const onboarding = {buttons:[]}
  if (!me.contactConfirmed && (generatedName || !validMobile(me.phone))) {
    act(onboarding,'confirmProfile','Confirm your profile',[
      F('name','Full name','text',generatedName ? '' : me.name),
      F('phone','Mobile number','tel',me.phone),
    ],v=>edit(me,contact(v)))
  }
  const notifications = page('Notifications')
  const notes = items('Notice').filter(
    (n) => n.to === user || (n.to === 'All' && mine) || n.to === role,
  )
  // Display receipts are separate from the user's explicit inbox read state.
  const popups = []
  const shown = new Set(mine?.popupIds || [])
  const scheduled = mine?.roles.some(isStaff) && !ended && event.status !== 'Archived'
    ? items('Meeting').filter(x => x.ids.includes(user) && !x.present && x.day >= today)
    : []
  const pendingIds = new Set(scheduled.map(x => 'meeting:' + x.id))
  if (mine?.roles.includes(DEL))
    for (const n of items('Notice')) {
      if (n.read?.includes(user) || n.meeting || ![user, 'All', DEL].includes(n.to)) continue
      const id = 'notice:' + n.id
      pendingIds.add(id)
      if (del && !shown.has(id))
        popups.push({ id, title: n.title, meta: date(n.at), page: 'Notifications' })
    }
  for (const x of scheduled) {
    const id = 'meeting:' + x.id
    if (staff && !shown.has(id)) popups.push({ id, title: x.title, meta: 'Meeting · ' + x.day, page: 'Meetings' })
  }
  for (const n of notes.slice().reverse()) {
    const seen = n.read?.includes(user),
      r = row(notifications, n.title, date(n.at), seen ? 'Read' : 'Unread')
    if (!seen)
      act(r, 'read:' + n.id, 'Mark read', [], () =>
        edit(n, { read: [...(n.read || []), user] }),
      )
  }
  if (sec)
    act(
      notifications,
      'announce',
      'Send announcement',
      [text, desc, F('to', 'Audience', ['All', ...roles, ...people(members)])],
      (v) => notice(v.to, v.title + ' · ' + v.details),
    )
  const support = page('Support', 'Request help with your account or event.')
  act(support, 'ticket', 'Request help', [text, desc], (v) =>
    add('Ticket', { ...v, status: 'Open' }),
  )
  for (const t of items('Ticket').filter((t) => tech || t.actor === user)) {
    const r = row(support, t.title, name(t.actor), t.status, {
      Details: t.details,
      Response: t.reply,
    })
    if (tech)
      act(
        r,
        'reply:' + t.id,
        'Respond',
        [desc, F('status', 'Status', ['Open', 'Resolved'])],
        (v) => {
          edit(t, { status: v.status, reply: v.details })
          notice(t.actor, v.details)
        },
      )
  }
  website({role,e,items,add,edit,page,row,act,F,O,file,seed})
  if (role === 'Founder') {
    const assets = page('Public assets', 'Only upload material approved for public sharing. Anyone with a link can open these files.')
    act(assets, 'publishAsset', 'Upload public asset', [text, file('PDF, JPEG, PNG or WebP · up to 5 MB', false, 'media')], v => {
      const ext = {'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[v.file.type]
      check(ext, 'Select a PDF, JPEG, PNG or WebP.')
      add('PublicAsset', {title:v.title, size:v.file.size, objectKey:v.file.key + '.' + ext})
    })
    for(const a of items('PublicAsset').reverse()) {
      const r = row(assets,a.title,date(a.at),'Public asset')
      if(a.status!=='Revoked')r.mediaPath = '/media/' + a.objectKey
      if(/^[a-f0-9-]{36}\.(png|jpe?g|webp)$/.test(a.objectKey)){
        if(a.status!=='Revoked')act(r,'revokeImage:'+a.id,'Revoke unused image',[],()=>edit(a,{status:'Revoked'}),true)
        else r.status='Revoked'
        act(r,'recoverImage:'+a.id,'Restore within 7 days',[],()=>edit(a,{status:'Active',restoreAt:now}),true)
      }
    }
  }
  if (sec) {
    const p = page(
      'Event settings',
      registrationHint + ' Dates use India Standard Time. Archiving locks operational changes.',
    )
    const custom=(key,label)=>O(key,label,'textarea',event[key])
    function copy(v){
      for(const key of ['pageFields','sealFields','directoryFields','faq']){
        if(!v[key])continue
        let entries
        try {entries=JSON.parse(v[key])} catch {}
        check(Array.isArray(entries) && entries.length<=24 && entries.every(pair=>
          Array.isArray(pair) && pair.length===2 && pair.every((x,i)=>typeof x==='string' &&
            x.trim() && x.length<=(i?1600:100))), 'Use up to 24 complete label and text pairs.')
      }
      if(v.file){
        const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[v.file.type]
        check(ext,'Choose an image.')
        const objectKey=v.file.key+'.'+ext
        add('PublicAsset',{title:'Event poster · '+event.name,objectKey,size:v.file.size})
        v.poster='/media/'+objectKey
      }
      delete v.file
      edit(event,v)
    }
    const web=page('Public event page','Drafts show only the sealed preview. Published editions use the event settings and the full page below. Blank fields use defaults. Archived events disappear from the programme.')
    act(web,'sealCopy','Edit sealed preview',[
      O('sealLabel','Public menu and directory label','text',event.sealLabel),
      O('sealTitle','Public hero title','text',event.sealTitle),
      custom('sealText','Public teaser'),custom('sealFields','Public preview fields')
    ],copy)
    act(web,'pageCopy','Edit published page',[
      O('cardTitle','Menu and directory label','text',event.cardTitle),
      custom('cardText','Directory summary'),O('pageTitle','Hero title','text',event.pageTitle),
      custom('pageIntro','Hero text'),O('startTime','Start time with time zone','text',event.startTime),
      custom('pageFields','Custom details'),O('committeeHeading','Committee heading','text',event.committeeHeading),
      custom('registrationText','Registration instructions'),custom('faq','Frequently asked questions'),
      file('Public event poster · JPEG, PNG or WebP',true,'image')
    ],copy)
    if(event.poster)act(web,'clearEventPoster','Remove event poster',[],()=>edit(event,{poster:''}),true)
    if(e==='prism')act(web,'directoryCopy','Edit events directory',[
      O('directoryTitle','Directory hero title','text',event.directoryTitle),
      custom('directoryIntro','Directory introduction'),custom('directoryFields','Directory fields')
    ],copy)
    else web.hint+=' Switch to IRIS Prism to edit the shared directory.'
    function settings(x) {
      return [
        F('name', 'Event name', 'text', x.name),
        F('slug', 'Unique short code', 'text', x.slug),
        O('description', 'Description', 'textarea', x.description),
        O('venue', 'Venue or format', 'text', x.venue),
        O('start', 'Starts', 'date', x.start),
        O('end', 'Ends', 'date', x.end),
        O('opens', 'Registration opens', 'date', x.opens),
        O('closes', 'Registration closes', 'date', x.closes),
        F('fee', 'Fee (₹)', 'money', String((x.fee || 0) / 100)),
        F('ca', 'CA applications', ['Closed', 'Open'], x.ca),
        ...(!x.registrationForm ? [O('question', 'Extra registration question', 'text', x.question)] : []),
        O('perks', 'Reward terms', 'textarea', x.perks),
        F('status', managed ? 'Stage (publication is separate)' : 'Stage', phases, x.status),
        file('Event logo', true, 'image'),
      ]
    }
    function validate(v, id) {
      v.slug = v.slug.toUpperCase()
      check(
        /^[A-Z0-9-]{2,20}$/.test(v.slug) &&
          !rows.some(
            (t) => t.kind === 'Event' && t.slug === v.slug && t.id !== id,
          ),
        'Use a unique short code',
      )
      if (id && members.length)
        check(
          v.slug === event.slug,
          'The short code is permanent after assignment',
        )
      check(
        !(v.start || v.end) || (v.start && v.end && v.start <= v.end),
        'Enter both event dates in order',
      )
      check(
        !v.opens || !v.closes || v.opens <= v.closes,
        'Check registration dates',
      )
      check(
        v.status !== 'Event active' || v.start,
        'Set event dates before activation',
      )
    }
    act(p, 'event', 'Edit event', settings(event), (v) => {
      validate(v, e)
      if (managed && ['status','fee','opens','closes','question'].some(k => (v[k] ?? '') !== (event[k] ?? '')))
        v.registrationPublished = false
      edit(event, { ...v, file: v.file || event.file })
    })
    act(p, 'createEvent', 'Create event', settings({}), (v) => {
      validate(v)
      const x = add('Event', { ...v, e: null, registrationPublished: false })
      join(user, [role], x.id)
    })
    row(
      p,
      event.name,
      event.venue,
      displayStage(event),
      {
        Stage: event.status,
        Registration: registrationHint,
        Start: event.start,
        End: event.end,
        Fee: rupee(event.fee),
        Description: event.description,
      },
      event.file,
    )
    const roster = page(
      'Members',
      'New invitations include the portal link and positions. If email fails, share the portal link and ask the member to choose Activate → Send or resend code.',
    )
    for (const i of items('Invitation').filter((i) => i.status === 'Pending')) {
      const pending = row(roster, i.name, i.roles.join(', '), 'Pending activation', {
        Email: i.email, 'Last attempt': i.mail?.at ? date(i.mail.at) : '',
      })
      pending.delivery = mailLabel(i.mail, now)
      act(pending, 'resend:' + i.id, 'Resend invitation', [], () => {
        edit(i, { mail: startMail(now, i.mail) })
      })
      if (i.mail?.messageId)
        act(pending, 'delivery:' + i.id, 'Check delivery', [], () => {
          edit(i, { mail: { ...i.mail, checkId: uid() } })
        })
    }
    const assign = F('roles', 'Positions', {
      multi: roles.filter((r) => r !== DEL),
    })
    act(roster, 'invite', 'Add member', [person, email, assign], (v) => {
      const account = rows.find((t) => t.kind === 'User' && t.email === v.email)
      if (account) {
        check(account.status === 'Active', 'Account unavailable')
        join(account.id, v.roles)
      } else {
        check(
          !items('Invitation').some(
            (i) => i.email === v.email && i.status === 'Pending',
          ),
          'Already invited',
        )
        add('Invitation', { ...v, status: 'Pending', mail: startMail(now) })
      }
    })
    const dest = events.filter(
      (x) =>
        x.id !== e &&
        x.roles.some((r) => secret.includes(r)) &&
        x.status !== 'Archived',
    )
    if (dest.length)
      act(
        roster,
        'memberCopy:reassign',
        'Appoint in another event',
        [
          F('target', 'Destination', opts(dest)),
          F('account', 'Existing member', people(members)),
          assign,
        ],
        (v) => join(v.account, v.roles, v.target),
      )
    if (dest.length)
      act(
        roster,
        'memberCopy',
        'Copy staff to event',
        [
          F('target', 'Destination', opts(dest)),
          F('ids', 'Members', { multi: people(staffers) }),
        ],
        (v) =>
          v.ids.forEach((u) =>
            join(
              u,
              members.find((m) => m.user === u).roles.filter(isStaff),
              v.target,
            ),
          ),
      )
    for (const m of items('Member')) {
      const r = row(roster, label(m.user), m.roles.join(' · '), m.status, {
        Contact: by(m.user)?.email,
        Mobile: m.status==='Active' && by(m.user)?.contactConfirmed ? by(m.user).phone : '',
      })
      if (m.user === user && role === 'Founder')
        act(
          r,
          'selfRoles:' + m.id,
          'Manage my positions',
          [{ ...assign, value: m.roles.filter(isStaff) }],
          (v) =>
            edit(m, {
              roles: [
                ...new Set([
                  'Founder',
                  ...v.roles,
                  ...m.roles.filter((x) => x === DEL),
                ]),
              ],
            }),
        )
      if (m.user !== user && by(m.user).status === 'Active') {
        if (m.status === 'Active') {
          act(
            r,
            'roles:' + m.id,
            'Change roles',
            [
              {
                ...assign,
                value: m.roles.filter(isStaff),
                optional: m.roles.includes(DEL),
              },
            ],
            (v) => {
              edit(m, {
                roles: [...v.roles, ...m.roles.filter((x) => x === DEL)],
              })
              notice(m.user, 'Your event roles changed')
            },
          )
          act(
            r,
            'revoke:' + m.id,
            'Revoke access',
            [],
            () => edit(m, { status: 'Revoked' }),
            true,
          )
        } else
          act(r, 'restore:' + m.id, 'Restore membership', [], () =>
            edit(m, { status: 'Active' }),
          )
        if (
          role === 'Founder' &&
          !rows.some(
            (a) =>
              a.kind === 'Member' &&
              a.user === m.user &&
              a.e !== e &&
              a.status === 'Active',
          )
        )
          act(
            r,
            'delete:' + m.id,
            'Delete account',
            [F('confirm', 'Type the login ID')],
            (v) => {
              const u = by(m.user)
              check(v.confirm === u.login, 'Login ID does not match')
              edit(m, { status: 'Revoked' })
              edit(u, {
                status: 'Deleted',
                email: '',
                name: 'Deleted account',
                phone: '',
                file: null,
                school: '',
                hash: null,
                identity: null,
              })
            },
            true,
          )
      }
    }
  }
  const activationTargets = new Map()
  if (sec || tech || da) {
    function offerCode(record, target, email, roles) {
      if (!tech || !email || email === me.email || roles.some(r => secret.includes(r) || r === IT)) return
      const account = rows.find(x => x.kind === 'User' && x.email === email)
      if (account && (account.identity || account.status !== 'Active' || target.kind === 'Invitation')) return
      if (account && rows.some(m => m.kind === 'Member' && m.user === account.id &&
        m.roles.some(r => secret.includes(r) || r === IT))) return
      const key = 'activation:' + target.id
      act(record, key, 'Generate activation code', [
        F('confirmed', 'I verified the recipient using their known contact details', {consent:true})
      ], () => {})
      if (actions.has(key)) {
        actions.get(key).spec.recipient = email
        activationTargets.set(key, email)
      }
    }
    const p = page(
      'Account support',
      'Invitations attach to a matching verified email at sign-in. Use support for recovery.',
    )
    for (const i of items('Invitation').filter(
      (i) => i.status === 'Pending' && !da,
    )) {
      const r = row(p, i.name, i.roles.join(' · '), i.status, {
        Email: i.email,
      })
      offerCode(r, i, i.email, i.roles)
      if (sec)
        act(
          r,
          'cancel:' + i.id,
          'Cancel invitation',
          [],
          () => edit(i, { status: 'Cancelled' }),
          true,
        )
    }
    for (const m of members.filter(
      (m) => !by(m.user).identity && (!da || m.roles.includes(DEL)),
    )) {
      const r = row(p, label(m.user), by(m.user).email, 'Awaiting activation')
      offerCode(r, m, by(m.user).email, m.roles)
    }
    if (tech && items('Invitation').some((i) => i.status === 'Pending'))
      act(
        p,
        'provision',
        'Provision approved member',
        [
          F(
            'invite',
            'Approved invitation',
            opts(items('Invitation').filter((i) => i.status === 'Pending')),
          ),
        ],
        (v) => {
          const i = by(v.invite)
          check(
            !rows.some((t) => t.kind === 'User' && t.email === i.email),
            'Account already exists',
          )
          const id = uid()
          add('User', {
            id,
            e: null,
            email: i.email,
            name: i.name,
            status: 'Active',
            login: code('U', id),
          })
          join(id, i.roles)
          edit(i, { status: 'Provisioned' })
        },
      )
  }

  const regs = items('Registration'),
    approved = regs.filter((x) => x.status === 'Approved'),
    committees = items('Committee'),
    committee = (id) => committees.find((c) => c.id === id)
  const reg = regs.find((r) => r.user === user),
    assignments = items('Board')
  const count = (u) =>
    approved.filter((r) => r.ref === u && r.amount > 0).length
  const bank = funds(rows, e),
    ledger = (pageName) =>
      page(pageName, 'Amounts in INR · Fundraising is held separately.')
  if (sec || fin) {
    const p = ledger('Ledger')
    for (const [k, n] of Object.entries(bank))
      row(p, k[0].toUpperCase() + k.slice(1), rupee(n))
    for (const r of rows.filter(
      (r) =>
        (r.kind === 'Transfer' && (r.to === e || r.e === e)) ||
        (r.e === e &&
          ['Registration', 'Expense', 'Fundraising', 'Sponsorship'].includes(
            r.kind,
          )),
    ))
      row(
        p,
        r.kind + ' · ' + (r.name || r.title || name(r.user)),
        rupee(r.amount) + ' · ' + date(r.at),
        r.status,
        { Reference: r.tx },
      )
    if (fin) {
      const summary = page(
        'Income breakdown',
        'Approved income only · restricted fundraising shown separately',
      )
      for (const k of ['Registration', 'Sponsorship', 'Fundraising']) {
        const n = items(k)
          .filter((x) => x.status === 'Approved')
          .reduce((a, x) => a + x.amount, 0)
        const r = row(
          summary,
          k,
          rupee(n),
          k === 'Fundraising' ? 'Reserved' : 'Available',
        )
        r.progress = (100 * n) / Math.max(1, bank.income + bank.reserve)
      }
      metric('Available', rupee(bank.available), 'After commitments')
      metric('Cash balance', rupee(bank.cash), 'After payments')
      metric('Fundraising', rupee(bank.reserve), 'Restricted reserve')
      metric('Income', rupee(bank.income), 'Verified receipts')
    }
    const t = page('Carry-forward')
    if (sec)
      act(
        t,
        'transfer',
        'Request transfer',
        [
          F(
            'to',
            'New event',
            opts(
              events.filter(
                (x) =>
                  x.id !== e &&
                  x.roles.some((r) => secret.includes(r)) &&
                  x.status !== 'Archived',
              ),
            ),
          ),
          amt,
        ],
        (v) => {
          check(
            v.amount > 0 && v.amount <= bank.available,
            'Check available balance',
          )
          add('Transfer', { ...v, status: 'Pending' })
          notice(FIN, 'Transfer awaiting review')
        },
      )
    for (const x of items('Transfer')) {
      const r = row(t, by(x.to).name, rupee(x.amount), x.status)
      if (fin && x.status === 'Pending')
        review(r, x, () =>
          check(
            x.amount <= bank.available && by(x.to).status !== 'Archived',
            'Insufficient funds or destination closed',
          ),
        )
    }
  }
  function unique(v, id) {
    check(v.amount > 0, 'Amount must be positive')
    if (v.tx)
      check(
        !rows.some(
          (x) =>
            x.tx &&
            x.id !== id &&
            x.status !== 'Rejected' &&
            x.tx.toUpperCase() === v.tx.toUpperCase(),
        ),
        'Transaction ID already recorded',
      )
  }
  function review(r, x, approve) {
    act(r, 'approve:' + x.id, 'Approve', [], () => {
      approve()
      edit(x, { status: 'Approved' })
      notice(x.actor, x.kind + ' approved')
    })
    act(
      r,
      'reject:' + x.id,
      'Reject',
      [desc],
      (v) => {
        edit(x, { status: 'Rejected', reason: v.details })
        notice(x.actor, x.kind + ' rejected · ' + v.details)
      },
      true,
    )
  }
  const paymentInfo = () => {
    files.set(destination.file.key, {...destination.file, staged:true})
    return {upi:destination.upi, payee:destination.payee, key:destination.file.key}
  }
  if(role==='Founder' && pages['Event settings']){
    const panel = pages['Event settings']
    const unpublish = () => {
      if (managed && published) edit(event, {registrationPublished:false})
    }
    if (managed && published)
      act(panel,'pauseRegistration','Pause registration',[],unpublish,true)
    else if (managed && !blocker && event.slug)
      act(panel,'publishRegistration','Publish registration',[
        F('confirm','Type ' + event.slug + ' to open registration' + (event.fee ? ' and accept payments of ' + rupee(event.fee) : ' for free')),
      ],v=>{
        check(v.confirm === event.slug,'Enter the event short code exactly as shown.')
        edit(event,{registrationPublished:true})
      })
    panel.payment = {admin:true, free:event.fee===0, fee:rupee(event.fee || 0), accepting,
      enabled:!!destination?.enabled, ...(configured ? paymentInfo() : {})}
    act(panel,'paymentSetup','Set up UPI',[
      F('payee','Payee name shown in the UPI app','text',destination?.payee),
      F('upi','UPI ID','text',destination?.upi),
      file('Static UPI QR · PNG, JPEG or WebP up to 5 MB',false,'image'),
    ],v=>{
      check(/^[a-z0-9._-]{2,128}@[a-z0-9.-]{2,64}$/i.test(v.upi),'Enter a valid UPI ID.')
      check(v.payee.length<=80 && !/[<>]/.test(v.payee),'Check the payee name.')
      check(['image/png','image/jpeg','image/webp'].includes(v.file.type),'Choose a QR image.')
      if (event.fee) unpublish()
      const draft={...v,enabled:false}
      if(destination)edit(destination,draft)
      else add('PaymentSetup',draft)
    })
    if(configured){
      if(destination.enabled)act(panel,'pauseUPI','Pause payments',[],()=>{
        if (event.fee) unpublish()
        edit(destination,{enabled:false})
      },true)
      else if(event.fee>0)act(panel,'enableUPI','Approve UPI details',[
        F('confirm','Re-enter the verified UPI ID'),
      ],v=>{
        check(v.confirm===destination.upi,'The ID must match the saved payment details.')
        edit(destination,{enabled:true})
      })
    }
  }
  const regPage = page(
    da || fin || sec ? 'Registrations' : 'My registration',
    !windowOpen && sec ? registrationHint :
    !windowOpen ? 'Public registration is closed. Please wait for the official opening.'
      : event.fee ? 'Approved payments earn referral credit. Registration fees are non-refundable.'
      : 'Registration is free. No payment is required.',
  )
  if(!reg && ev && (accepting || !windowOpen))
    regPage.payment = accepting ? {accepting, fee:rupee(event.fee), ...paymentInfo()} : {accepting:false}
  if (regPage.title === 'My registration' && windowOpen && !reg && committees.length)
    for (const c of committees)
      row(regPage, c.name, c.agenda, 'Committee preference', {
        Portfolios: c.list,
      })
  const paid = [amt, tx, proof]
  if (!windowOpen && reg?.status === 'Correction')
    act(regPage, 'fix', 'Correct payment', paid, (v) => {
      unique(v, reg.id)
      edit(reg, { ...v, status: 'Pending', reason: '' })
      notice(FIN, 'Corrected payment · ' + me.name)
    })
  const basics = [F('school', 'Institution'), F('phone', 'Contact number', 'tel')]
  const referral = O('referral', 'Referral code')
  const tail = [referral, ...(event.fee ? paid : [])]
  if (sec && event.status !== 'Archived') {
    const panel = pages['Event settings']
    act(panel,'registrationForm','Registration form',[F('questions','Questions','formDefinition')],v=>{
      check(!windowOpen && !published, 'Pause registration before editing the form.')
      edit(event,{registrationForm:v.questions,formVersion:uid(),question:''})
    })
    panel.buttons.at(-1).builder = {
      questions: questions(event), locked: windowOpen || published,
      basics, tail, sources: events.filter(x=>x.id!==e && x.roles.some(r=>secret.includes(r)))
        .map(x=>({name:x.name,id:x.id,questions:questions(by(x.id))})),
    }
  }
  const prefs = [
    ...(event.registrationForm ? [
      F('formVersion','Form version','hidden',event.formVersion),
      ...questionFields(event.registrationForm),
    ] : [
      F('preferences', 'Committee and portfolio preferences', 'textarea'),
      ...(event.question ? [F('answer', event.question)] : []),
    ]),
    referral,
  ]
  function register(v, u, existing) {
    check(
      !regs.some((r) => r.user === u && r !== existing),
      'Registration already exists',
    )
    const ref = v.referral
      ? members.find((m) => code('REF', m.id) === v.referral.toUpperCase())
      : null
    check(!v.referral || (ref && ref.user !== u), 'Invalid referral code')
    if (v.type === 'Standard' && event.fee && v.amount !== event.fee)
      check(
        v.amount < event.fee &&
          items('Reward').some(
            (x) => x.user === u && x.level === '10' && x.status === 'Approved',
          ),
        'Use the event fee or an approved CA discount',
      )
    if (v.type === 'Complimentary') {
      check(!!v.reason, 'Enter waiver approval details')
      v.amount = 0
    } else if (v.type === 'CA reward') {
      check(
        items('Reward').some(
          (x) => x.user === u && x.level === '15' && x.status === 'Approved',
        ) && count(u) >= 15,
        'CA Head must approve the 15-referral reward',
      )
      v.amount = 0
    } else if (event.fee === 0 && !v.amount) v.amount = 0
    else {
      unique(v, existing?.id)
      check(v.file && v.tx, 'Payment evidence required')
    }
    if (event.registrationForm) {
      check(v.formVersion === event.formVersion, 'The registration form changed. Refresh and try again.')
      v.answers = event.registrationForm.map(({label,type},i)=>{
        const key='question'+i, value=v[key]
        delete v[key]
        return {label,type,value}
      })
      v.preferences = ''
      v.answer = ''
    }
    const data = {
      ...v,
      user: u,
      ref: ref?.user,
      status: 'Pending',
      name: name(u),
    }
    if (existing) edit(existing, data)
    else add('Registration', data)
    notice(FIN, 'New registration awaiting verification')
  }
  if (windowOpen && (!reg || ['Correction', 'Rejected'].includes(reg.status)))
    act(
      regPage,
      'register',
      'Register for ' + event.name,
      [...basics.map(f=>({...f,value:me[f.key] || ''})), ...prefs, ...(event.fee ? paid : [])],
      (v) => register({ ...v, type: 'Standard' }, user, reg),
    )
  if (da) {
    for (const x of items('Reward').filter(
      (x) =>
        x.level === '15' &&
        x.status === 'Approved' &&
        !regs.some((r) => r.user === x.user),
    ))
      row(regPage, name(x.user), by(x.user).email, 'CA waiver ready')
    for (const type of ['Paid', 'Complimentary', 'CA reward'])
      act(
        regPage,
        'manual:' + type,
        type + ' registration',
        [
          person,
          email,
          ...basics,
          ...prefs,
          ...(type === 'Paid'
            ? paid
            : type === 'Complimentary'
              ? [F('reason', 'Authorisation and reason')]
              : []),
        ],
        (v) => {
          let u = rows.find((r) => r.kind === 'User' && r.email === v.email)
          if (!u) {
            const id = uid()
            u = add('User', {
              id,
              e: null,
              login: code('U', id),
              name: v.name,
              email: v.email,
              status: 'Active',
            })
          }
          check(u.status === 'Active', 'Account unavailable')
          register({ ...v, type }, u.id)
        },
      )
  }
  for (const x of regs.filter((x) => fin || sec || da || x.user === user)) {
    const r = row(
      regPage,
      x.name,
      rupee(x.amount) + ' · ' + x.type,
      x.status,
      {
        Preferences: x.preferences,
        Institution: x.school,
        Contact: x.phone,
        Response: x.answer,
        ...Object.fromEntries((x.answers || []).map(({label,value},i)=>[
          (i+1)+'. '+label, Array.isArray(value) ? value.join(', ') : value
        ])),
        Reference: x.tx,
        Reason: x.reason,
        Committee: committee(x.committee)?.name,
        Portfolio: x.portfolio,
        Email: by(x.user).email,
      },
      fin || x.user === user ? x.file : null, true,
    )
    if (fin && x.status === 'Pending') {
      review(r, x, () => {
        if (x.amount) unique(x, x.id)
        if (x.type === 'CA reward')
          check(
            members.find((m) => m.user === x.user)?.roles.includes(CA) &&
              count(x.user) >= 15,
            'Verify current CA reward eligibility',
          )
        join(x.user, [DEL])
        notice(DA, 'Ready for allotment · ' + x.name)
        // review() already notifies the submitter. Manual entries have a different recipient.
        if (x.user !== x.actor) notice(x.user, 'Registration approved')
        if (x.ref && x.amount) notice(x.ref, 'A paid referral was verified')
      })
      act(r, 'correct:' + x.id, 'Request correction', [desc], (v) => {
        edit(x, { status: 'Correction', reason: v.details })
        notice(x.user, v.details)
      })
    }
    if (da && ['Correction', 'Rejected'].includes(x.status))
      act(r, 'fixManual:' + x.id, 'Submit corrected receipt', paid, (v) => {
        unique(v, x.id)
        edit(x, { ...v, type: 'Paid', status: 'Pending', reason: '' })
        notice(FIN, 'Payment updated · ' + x.name)
      })
    if (da && x.status === 'Approved')
      act(
        r,
        'assign:' + x.id,
        'Assign portfolio',
        [
          F('committee', 'Committee', opts(committees), x.committee),
          F('portfolio', 'Portfolio', 'text', x.portfolio),
        ],
        (v) => {
          const c = committee(v.committee),
            others = approved.filter((t) => t !== x && t.committee === c.id)
          check(
            others.length < c.seats &&
              !others.some(
                (t) => t.portfolio.toLowerCase() === v.portfolio.toLowerCase(),
              ),
            'Seat unavailable',
          )
          check(
            !c.list ||
              c.list
                .split('\n')
                .map((s) => s.trim())
                .includes(v.portfolio),
            'Select a listed portfolio',
          )
          edit(x, v)
          notice(x.user, 'Allotment · ' + c.name + ' · ' + v.portfolio)
        },
      )
  }
  if (del)
    page(
      'Paper submissions',
      active && reg?.committee
        ? 'Upload PDF or DOCX · up to 5 MB'
        : 'Requires an allotment and active event dates in IST.',
    )
  if (da || sec || bh || del || eb) {
    const p = page('Committees'),
      visible = (c) =>
        da ||
        sec ||
        bh ||
        (del && reg?.status === 'Approved' && reg.committee === c.id) ||
        (eb && assignments.some((a) => a.user === user && a.committee === c.id))
    const setup = (c) => [
      F('name', 'Committee', 'text', c?.name),
      F('seats', 'Number of seats', 'number', String(c?.seats || 30)),
      O('agenda', 'Agenda', 'textarea', c?.agenda),
      O('fullName','Public full title','text',c?.fullName),
      O('briefing','Public briefing','textarea',c?.briefing),
      O('prep','Public preparation advice','textarea',c?.prep),
      O('list', 'Portfolios, one per line', 'textarea', c?.list),
    ]
    if (da)
      act(p, 'committee', 'Create committee', setup(), (v) => {
        check(
          v.seats > 0 &&
            v.seats <= 500 &&
            !committees.some(
              (c) => c.name.toLowerCase() === v.name.toLowerCase(),
            ),
          'Check capacity and committee name',
        )
        add('Committee', v)
      })
    for (const c of committees.filter(visible)) {
      const seats = approved.filter((x) => x.committee === c.id)
      const r = row(p, c.name, c.agenda, seats.length + ' / ' + c.seats, {
        Portfolio: del ? reg?.portfolio : undefined,
        Options: da ? c.list : undefined,
        Board: assignments
          .filter((a) => a.committee === c.id)
          .map((a) => a.position + ' · ' + name(a.user))
          .join(', '),
      })
      r.matrix = [seats.length, c.seats]
      if (da) {
        act(r, 'editCommittee:' + c.id, 'Edit committee', setup(c), (v) => {
          check(
            v.seats >= Math.max(1, seats.length) && v.seats <= 500,
            'Check capacity',
          )
          edit(c, v)
        })
        act(
          r,
          'resource:' + c.id,
          'Upload resource',
          [
            text,
            F('type', 'Category', [
              'Rules of procedure',
              'Study guide',
              'Other',
            ]),
            file('Document', false, 'resource'),
          ],
          (v) => {
            add('Resource', { ...v, committee: c.id })
            seats.forEach((x) => notice(x.user, 'New resource · ' + v.title))
          },
        )
      }
      if (eb || da)
        for (const d of seats)
          row(
            page('Committee roster'),
            d.name,
            d.portfolio,
            idFor(
              items('Member').find((m) => m.user === d.user),
              DEL,
            ),
          )
      for (const t of items('Resource').filter((t) => t.committee === c.id))
        row(page('Academic resources'), t.title, c.name, t.type, {}, t.file)
      if (eb || del) {
        const papers = page(
          'Paper submissions',
          active
            ? 'Submissions open · IST'
            : 'Closed outside active event dates · IST',
        )
        if (active && del)
          act(
            papers,
            'paper',
            'Submit paper',
            [
              text,
              F('type', 'Category', [
                'Position paper',
                'Working paper',
                'Draft resolution',
                'Other',
              ]),
              file('Academic document', false, 'paper'),
            ],
            (v) => {
              const old = items('Paper').filter(
                (p) =>
                  p.actor === user &&
                  p.committee === c.id &&
                  p.type === v.type &&
                  p.title === v.title,
              )
              old.forEach((o) => edit(o, { status: 'Replaced' }))
              add('Paper', {
                ...v,
                status: 'Submitted',
                committee: c.id,
                portfolio: reg.portfolio,
                version: old.length + 1,
              })
            },
          )
        for (const t of items('Paper').filter(
          (t) => t.committee === c.id && (eb || t.actor === user),
        ))
          row(
            papers,
            t.title,
            name(t.actor) + ' · ' + t.portfolio + ' · v' + t.version,
            t.status,
            { Submitted: date(t.at), Category: t.type, Committee: c.name },
            t.file, true,
          )
      }
    }
    if (bh) {
      const b = page('Board assignments')
      act(
        b,
        'assignEB',
        'Appoint board member',
        [
          F(
            'user',
            'Member',
            people(members.filter((m) => m.roles.includes(EB))),
          ),
          F('committee', 'Committee', opts(committees)),
          F('position', 'Position', ['Chair', 'Co-Chair']),
        ],
        (v) => {
          const a = assignments.find(
            (a) => a.committee === v.committee && a.position === v.position,
          )
          if (a) edit(a, v)
          else add('Board', v)
          notice(v.user, 'Assigned to ' + committee(v.committee).name)
        },
      )
      assignments.forEach((a) =>
        row(b, name(a.user), committee(a.committee).name, a.position),
      )
    }
  }
  if (fin || sec || [LOG, HOS, OPS].includes(role)) {
    const p = page(
      'Expenses',
      'Approved commitments reduce available funds. Mark paid when cash leaves the account.',
    )
    if (!fin && !sec)
      act(
        p,
        'expense',
        'Submit expense',
        [text, amt, O('vendor', 'Vendor'), desc, file('Receipt')],
        (v) => {
          unique(v)
          add('Expense', { ...v, role, status: 'Pending' })
          notice(FIN, 'Expense submitted · ' + v.title)
        },
      )
    for (const x of items('Expense').filter(
      (x) => fin || sec || x.role === role,
    )) {
      const r = row(
        p,
        x.title,
        rupee(x.amount) + ' · ' + x.role,
        x.status,
        { Vendor: x.vendor, Description: x.details, Reason: x.reason },
        x.file,
      )
      if (fin && x.status === 'Pending')
        review(r, x, () =>
          check(x.amount <= bank.available, 'Insufficient available funds'),
        )
      if (fin && x.status === 'Approved')
        act(r, 'paid:' + x.id, 'Mark paid', [], () =>
          edit(x, { status: 'Paid' }),
        )
    }
  }
  if (fin || sec) {
    const p = page('Fundraising', 'Restricted reserve · ' + rupee(bank.reserve))
    if (fin)
      act(
        p,
        'reserve',
        'Record contribution',
        [
          F('name', 'Source'),
          amt,
          tx,
          F('date', 'Received', 'date', today),
          proof,
        ],
        (v) => {
          unique(v)
          add('Fundraising', { ...v, status: 'Approved' })
        },
      )
    for (const x of items('Fundraising').reverse()) {
      const r=row(p,x.name,x.date+' · '+rupee(x.amount),x.status,
        {Reference:x.tx||x.reference,Email:x.email,Reason:x.reason},x.file,true)
      if((fin || role==='Founder') && x.status==='Pending'){
        act(r,'verifyGift:'+x.id,'Confirm receipt',[F('reference','Enter the transaction reference from the bank statement')],v=>{
          check(v.reference.toUpperCase()===x.reference,'Reference does not match.')
          unique({amount:x.amount,tx:x.reference},x.id)
          edit(x,{tx:x.reference,status:'Approved'})
        })
        act(r,'rejectGift:'+x.id,'Reject receipt',[desc],v=>edit(x,{status:'Rejected',reason:v.details}),true)
      }
    }
  }
  const sponsors = items('Sponsorship')
  if (fin || sp || sec) {
    const p = page('Sponsorship')
    if (sp)
      act(
        p,
        'sponsor',
        'Add sponsor',
        [F('name', 'Organisation'), F('contact', 'Contact'), amt, desc],
        (v) => {
          unique(v)
          add('Sponsorship', { ...v, status: 'Prospect' })
        },
      )
    for (const x of sponsors) {
      const r = row(
        p,
        x.name,
        rupee(x.amount),
        x.status,
        { Contact: x.contact, Notes: x.details, Reference: x.tx },
        x.file, true,
      )
      if (sp && ['Prospect', 'Rejected'].includes(x.status))
        act(r, 'payment:' + x.id, 'Submit receipt', [amt, tx, proof], (v) => {
          unique(v, x.id)
          edit(x, { ...v, status: 'Pending' })
          notice(FIN, 'Sponsor receipt · ' + x.name)
        })
      if (fin && x.status === 'Pending') review(r, x, () => unique(x, x.id))
    }
  }
  const partnerAudience = del || (role === 'Visitor' && !mine)
  if (sp || partnerAudience || sec) {
    const visible = items('Promotion')
      .filter(
        (t) =>
          sponsors.some(x => x.id === t.sponsor && x.status === 'Approved') &&
          t.status === 'Published' &&
          (!t.start || t.start <= today) &&
          (!t.end || t.end >= today),
      )
      .sort((a, b) => a.order - b.order)
    if (sp || sec || visible.length) {
      const p = page('Partners')
      if (sp)
        act(
          p,
          'promo',
          'Add artwork',
          [
            F(
              'sponsor',
              'Confirmed sponsor',
              opts(sponsors.filter((x) => x.status === 'Approved')),
            ),
            text,
            desc,
            O('url', 'Website', 'url'),
            F('order', 'Display order', 'number', '1'),
            O('start', 'From', 'date'),
            O('end', 'Through', 'date'),
            file('Partner banner · JPG, PNG or WebP up to 5 MB', false, 'image'),
          ],
          (v) => {
            check(!v.start || !v.end || v.start <= v.end, 'Check dates')
            add('Promotion', { ...v, status: 'Draft' })
          },
        )
      for (const t of partnerAudience ? visible : items('Promotion')) {
        const r = row(
          p,
          by(t.sponsor).name,
          t.title,
          t.status,
          { Offer: t.details },
          t.file, true,
        )
        r.url = t.url
        if (sp) {
          act(
            r,
            'art:' + t.id,
            'Edit artwork',
            [
              F('title', 'Title', 'text', t.title),
              F('details', 'Offer', 'textarea', t.details),
              O('url', 'Website', 'url', t.url),
              F('order', 'Display order', 'number', String(t.order)),
              O('start', 'From', 'date', t.start),
              O('end', 'Through', 'date', t.end),
              file('Replacement image', true, 'image'),
            ],
            (v) => {
              check(!v.start || !v.end || v.start <= v.end, 'Check dates')
              edit(t, { ...v, file: v.file || t.file })
            },
          )
          if (t.status !== 'Archived')
            act(
              r,
              'archive:' + t.id,
              'Archive promotion',
              [],
              () => edit(t, { status: 'Archived' }),
              true,
            )
        }
        if (sp)
          act(
            r,
            'publish:' + t.id,
            t.status === 'Published' ? 'Hide' : 'Publish',
            [],
            () =>
              edit(t, {
                status: t.status === 'Published' ? 'Hidden' : 'Published',
              }),
          )
      }
    }
  }

  if (
    ev &&
    (event.ca === 'Open' ||
      ch ||
      sec ||
      items('Application').some((a) => a.actor === user))
  ) {
    const p = page('CA applications')
    if (
      event.ca === 'Open' &&
      !mine?.roles.includes(CA) &&
      !items('Application').some((a) => a.actor === user)
    )
      act(
        p,
        'apply',
        'Become an ambassador',
        [
          F('school', 'Institution'),
          F('details', 'Why would you like to represent IRIS?', 'textarea'),
        ],
        (v) => {
          add('Application', { ...v, status: 'Pending' })
          notice(CH, 'New ambassador application')
        },
      )
    for (const x of items('Application').filter(
      (x) => ch || sec || x.actor === user,
    )) {
      const r = row(p, name(x.actor), x.school, x.status, {
        Application: x.details,
      })
      if (ch && x.status === 'Pending') review(r, x, () => join(x.actor, [CA]))
    }
  }
  if (sec || fin || da) {
    const p = page('Allotment summary')
    for (const c of committees) {
      const assigned = approved.filter((x) => x.committee === c.id)
      const r = row(
        p,
        c.name,
        assigned.length +
          ' assigned · ' +
          (c.seats - assigned.length) +
          ' seats left',
        c.seats + ' total',
      )
      r.matrix = [assigned.length, c.seats]
    }
  }
  if (mine) {
    const refs = page(
      'Referrals',
      event.perks ||
        'Only verified paid registrations count. Rewards are subject to change.',
    )
    const myCount = count(user)
    row(refs, code('REF', mine.id), 'Your referral code', myCount + ' verified')
    for (const m of members
      .filter((m) => sec || (ch && m.roles.includes(CA)) || (ca && m === mine))
      .sort((a, b) => count(b.user) - count(a.user))) {
      const n = count(m.user),
        r = row(refs, name(m.user), code('REF', m.id), n + ' verified')
      if (sec)
        r.details.Registrations = approved
          .filter((x) => x.ref === m.user && x.amount)
          .map((x) => x.name)
          .join(', ')
      if (m.roles.includes(CA)) {
        r.progress = Math.min(100, n * 5)
        for (const [level, title] of [
          ['10', 'Discount'],
          ['15', 'Free registration and merchandise'],
          ['20', 'Recommendation and reward'],
          ['Best', 'Best Campus Ambassador'],
        ]) {
          const reward = items('Reward').find(
            (x) => x.user === m.user && x.level === level,
          )
          const eligible =
            level === 'Best'
              ? ended &&
                !items('Reward').some((x) => x.level === 'Best') &&
                n > 0 &&
                !members.some((a) => a.roles.includes(CA) && count(a.user) > n)
              : n >= Number(level)
          r.details[title] = reward
            ? 'Approved · ' + reward.details
            : eligible
              ? 'Eligible'
              : level === 'Best'
                ? 'Pending selection'
                : n + ' / ' + level
          if (ch && eligible && !reward)
            act(
              r,
              'reward:' + m.id + ':' + level,
              'Approve ' + title,
              [F('details', 'Reward terms')],
              (v) => {
                add('Reward', { ...v, user: m.user, level, status: 'Approved' })
                notice(m.user, title + ' approved')
                if (level === '15')
                  notice(DA, 'CA waiver approved · ' + name(m.user))
              },
            )
        }
      }
    }
  }
  if (oc || del) {
    const p = page(
      'Registration desk',
      active ? 'Event day · ' + today : 'Check-in opens on active event dates.',
    )
    for (const x of approved.filter((x) => oc || x.user === user)) {
      const m = members.find((m) => m.user === x.user)
      if (!m) continue
      const entries = items('Attendance').filter((a) => a.user === x.user),
        entry = entries.find((a) => a.day === today)
      const r = row(p, x.name, idFor(m, DEL), entry?.status || 'Not marked', {
        Committee: committee(x.committee)?.name,
        Portfolio: x.portfolio,
        Contact: oc ? x.phone + ' · ' + by(x.user).email : '',
        Corrections: entries.flatMap((a) => a.history || []).join('\n'),
        History: entries
          .map(
            (a) => a.day + ' · ' + a.status + ' · ' + date(a.updated || a.at),
          )
          .join('\n'),
      })
      if (oc && active && (!entry || sec))
        act(
          r,
          'attendance:' + m.id,
          entry ? 'Correct attendance' : 'Mark present',
          entry ? [F('status', 'Attendance', ['Present', 'Absent']), desc] : [],
          (v) => {
            if (entry)
              edit(entry, {
                ...v,
                correctedBy: user,
                history: [
                  ...(entry.history || []),
                  entry.status +
                    ' · ' +
                    date(entry.updated || entry.at) +
                    ' · ' +
                    name(entry.correctedBy || entry.actor) +
                    ' · ' +
                    v.details,
                ],
              })
            else
              add('Attendance', { user: m.user, day: today, status: 'Present' })
            notice(
              x.user,
              'Attendance · ' + today + ' · ' + (v.status || 'Present'),
            )
          },
        )
    }
  }
  if (staff) {
    const previous = day(now - 86400000)
    if (
      !ended &&
      event.status !== 'Archived' &&
      mine.at &&
      day(mine.at) <= previous &&
      !items('Report').some(
        (x) => x.actor === user && x.day === previous && x.role === role,
      )
    ) {
      alerts.push(['Daily reports', 'Missing report · ' + previous])
      act(
        page('Daily reports', 'One report per role per day · 9 PM IST'),
        'late',
        'Submit yesterday’s report',
        [
          F('done', 'Work completed', 'textarea'),
          O('pending', 'Pending work', 'textarea'),
          O('issues', 'Challenges', 'textarea'),
          F('plan', 'Next steps', 'textarea'),
          file(),
        ],
        (v) => add('Report', { ...v, role, day: previous, status: 'Late' }),
      )
    }
    const tasks = page('Tasks', ca ? 'Update progress and comment on tasks assigned to you.' : 'Personal work and team assignments'),
      reports = page('Daily reports', 'One report per role per day · 9 PM IST'),
      meet = page('Meetings')
    const work = items('Task').filter(
      (x) => sec || x.user === user || (!ca && x.actor === user),
    )
    if (!ca) {
      const team = staffers.filter(
        (m) =>
          sec ||
          m.user === user ||
          (ch && m.roles.includes(CA)) ||
          (bh && m.roles.includes(EB)) ||
          (departments.includes(role) && m.roles.includes(role)),
      )
      act(
        tasks,
        'task',
        'Create task',
        [
          text,
          desc,
          F('ids', 'Assign to', { multi: people(team) }, [user]),
          F('due', 'Deadline', 'date', today),
          F('priority', 'Priority', ['Normal', 'High', 'Urgent']),
          file(),
        ],
        (v) => {
          const { ids, ...data } = v
          ids.forEach((u) => {
            add('Task', {
              ...data,
              role,
              user: u,
              status: 'Pending',
              progress: 0,
            })
            notice(u, 'New task · ' + v.title)
          })
        },
      )
    }
    for (const x of work) {
      const r = row(
        tasks,
        x.title,
        name(x.user) + ' · ' + x.due + ' · ' + x.priority,
        x.due < today && x.status !== 'Completed' ? 'Overdue' : x.status,
        {
          Assigned: x.actor === x.user ? 'Self-created' : name(x.actor),
          Department: x.role,
          Description: x.details,
          Comments: x.comments?.join('\n'),
        },
        x.file,
      )
      r.progress = x.progress
      act(
        r,
        'update:' + x.id,
        'Update task',
        [
          F(
            'status',
            'Status',
            ['Pending', 'In progress', 'Submitted for review', 'Completed'],
            x.status,
          ),
          F('progress', 'Progress (%)', 'number', String(x.progress)),
          O('comment', 'Comment', 'textarea'),
        ],
        (v) => {
          check(v.progress <= 100, 'Maximum progress is 100%')
          edit(x, {
            status: v.status,
            progress: v.status === 'Completed' ? 100 : v.progress,
            comments: v.comment
              ? [...(x.comments || []), name(user) + ' · ' + v.comment]
              : x.comments,
          })
          notice(
            x.actor === user ? x.user : x.actor,
            x.title + ' · ' + v.status,
          )
        },
      )
      if (x.user === user && x.due <= today && x.status !== 'Completed')
        alerts.push(['Tasks', x.title + ' · Due ' + x.due])
    }
    const submitted = items('Report').find(
      (x) => x.actor === user && x.role === role && x.day === today,
    )
    if (!submitted && !ended && event.status !== 'Archived') {
      if (hour >= 18 && mine.reportPopup?.[role] !== today)
        popups.unshift({ id: 'report:' + today, title: 'Submit your daily report',
          meta: role + ' · ' + today + ' · Due at 9 PM IST', page: 'Daily reports' })
      if (hour >= 21)
        alerts.unshift([
          'Daily reports',
          'Your daily report is pending · ' + role,
        ])
      act(
        reports,
        'report',
        'Submit daily report',
        [
          F('done', 'Completed work', 'textarea'),
          O('pending', 'Pending work', 'textarea'),
          O('issues', 'Challenges', 'textarea'),
          F('plan', 'Tomorrow’s plan', 'textarea'),
          O(
            'task',
            'Related task',
            opts(work, (x) => x.title),
          ),
          file(),
        ],
        (v) =>
          add('Report', {
            ...v,
            role,
            day: today,
            status: hour >= 21 ? 'Late' : 'Submitted',
          }),
      )
    }
    for (const x of items('Report').filter(
      (x) =>
        sec ||
        x.actor === user ||
        (ch && x.role === CA) ||
        (bh && x.role === EB),
    ))
      row(
        reports,
        name(x.actor),
        x.role + ' · ' + x.day,
        x.status,
        {
          Completed: x.done,
          Pending: x.pending,
          Challenges: x.issues,
          Plan: x.plan,
          Task: by(x.task)?.title,
        },
        x.file,
      )
    if (sec)
      act(
        meet,
        'meeting',
        'Schedule meeting',
        [
          text,
          F('day', 'Meeting date', 'date'),
          F('ids', 'Participants', { multi: people(staffers) }),
        ],
        (v) => {
          const meeting = add('Meeting', v)
          v.ids.forEach(to => add('Notice', { to, title: v.title + ' · ' + v.day, meeting: meeting.id }))
        },
      )
    for (const x of items('Meeting').filter(
      (x) => sec || x.ids.includes(user),
    )) {
      const r = row(
        meet,
        x.title,
        x.day,
        x.present?.includes(user)
          ? 'Present'
          : x.present
            ? 'Recorded'
            : 'Scheduled',
        { Present: sec ? x.present?.map(name).join(', ') : undefined },
      )
      if (sec && x.day <= today)
        act(
          r,
          'meeting:' + x.id,
          'Record attendance',
          [
            O(
              'present',
              'Present',
              { multi: x.ids.map((u) => [u, label(u)]) },
              x.present || [],
            ),
          ],
          (v) => edit(x, v),
        )
    }
  }
  if (desks[role]) {
    const p = page(role, 'Department records and current priorities')
    const fields = (x) => [
      F('category', 'Category', desks[role], x?.category),
      F('title', 'Title', 'text', x?.title),
      F('details', 'Details', 'textarea', x?.details),
      O('contact', 'Contact or location', 'text', x?.contact),
      O('due', 'Target date', 'date', x?.due),
      F(
        'status',
        'Stage',
        [
          'Pending',
          'In progress',
          'In review',
          'Approved',
          'Completed',
          'Blocked',
        ],
        x?.status,
      ),
      file(),
    ]
    act(p, 'record', 'Add record', fields(), (v) =>
      add('Record', { ...v, role }),
    )
    for (const x of items('Record').filter((x) => x.role === role)) {
      const r = row(
        p,
        x.title,
        x.category + ' · ' + (x.due || date(x.at)),
        x.status,
        { Details: x.details, Contact: x.contact },
        x.file, tech,
      )
      act(r, 'record:' + x.id, 'Edit record', fields(x), (v) =>
        edit(x, { ...v, file: v.file || x.file }),
      )
    }
  }
  if (mine) {
    const docs = page(
      'Documents',
      da ? 'Participation certificates require an approved registration and an assigned committee and portfolio.'
        : 'Print issued letters and certificates or save them as PDF.',
    )
    const designs = items('DocumentDesign').filter(d => d.type !== 'Retired')
    const designFor = type => designs.find(d => d.type === type)
    if (role === 'Founder') {
      act(docs, 'design', 'Manage templates', [
        F('type', 'Document type', Object.keys(titles)),
        file('Artwork', true, 'image'),
        F('layout', 'Field placement', 'textarea'),
        F('body', 'Approved text', 'textarea'),
      ], v => {
        const prior = designFor(v.type)
        const layout = validateLayout(v.layout, v.type)
        check(layout, 'Check the field positions and recipient size.')
        const artwork = v.file || prior?.file
        const design = { type:v.type, file:artwork, layout, body:v.body }
        if(prior) edit(prior, design)
        else add('DocumentDesign', design)
      })
      docs.designs = designs.map(d => {
        if(d.file) files.set(d.file.key, {...d.file, documentArt:true})
        return {type:d.type, layout:d.layout, body:d.body, file:d.file}
      })
      for(const d of designs) act(docs, 'defaultDesign:'+d.id, 'Reset '+d.type+' template', [],
        () => edit(d,{type:'Retired',file:null}), true)
    }
    const types = ch
      ? ['CA appointment', ...(ended ? ['CA completion'] : [])]
      : bh
        ? ['EB appointment']
        : da
          ? ['Delegate participation']
          : sec
            ? ['OC appointment', 'Letter of recommendation', 'Official letter']
            : []
    for (const type of types) {
      const group = members.filter((m) =>
        ch
          ? m.roles.includes(CA)
          : bh
            ? m.roles.includes(EB)
            : da
              ? m.roles.includes(DEL) && approved.some(r =>
                  r.user === m.user && committee(r.committee) && r.portfolio?.trim())
              : type === 'OC appointment'
                ? m.roles.some(isOC)
                : true,
      )
      const standard = !!titles[type]
      const design = designFor(type)
      act(
        docs,
        'issue:' + type,
        'Issue ' + type,
        [
          F('user', 'Recipient', people(group)),
          ...(standard ? [] : [
            F('body', 'Document text · use {name} and {event}', 'textarea', event.templates?.[type]),
            F('sign', 'Signatory'),
          ]),
        ],
        (v) => {
          check(
            !items('Document').some(
              (x) =>
                x.type === type &&
                x.user === v.user &&
                type !== 'Official letter',
            ),
            'Already issued',
          )
          if (standard) {
            v.body = design?.body || wording[type]
            v.sign = 'Harsh Aditya & Vaibhavi Singh'
          } else edit(event, { templates: { ...event.templates, [type]: v.body } })
          add('Document', {
            ...v,
            type,
            ...(standard ? {edition:event.name, artwork:design?.file, layout:design?.layout, styled:true} : {}),
            body: v.body.replace(/[{](name|event|roles)[}]/g, (_, field) =>
              field === 'name' ? name(v.user) : field === 'event' ? event.name :
              group.find(m => m.user === v.user).roles.filter(isOC).join(', ')),
            role,
            recipient: name(v.user),
          })
          notice(v.user, type + ' issued')
        },
      )
    }
    for (const x of items('Document').filter(
      (x) => x.user === user || sec || x.actor === user,
    )) {
      const r = row(docs, x.type, x.recipient, code('CERT', x.id), {
        Issued: date(x.at),
        Text: x.body,
        Signatory: x.sign,
        Office: x.role,
      })
      if(x.styled) {
        if(x.artwork) files.set(x.artwork.key,{...x.artwork, documentArt:true})
        r.design = {edition:x.edition, artwork:x.artwork, layout:x.layout}
      }
      r.print = x.status !== 'Revoked'
      if(!r.print)r.status='Revoked · '+r.status
      else if(sec)act(r,'revokeDocument:'+x.id,'Revoke credential',[],()=>edit(x,{status:'Revoked',revokedAt:now}),true)
    }
  }
  if (staffers.length && sec) {
    const p = page('Reporting status', 'Today · ' + today + ' IST')
    for (const m of staffers)
      for (const r of m.roles.filter(isStaff)) {
        const report = items('Report').find(
          (t) => t.actor === m.user && t.role === r && t.day === today,
        )
        row(
          p,
          name(m.user),
          r,
          report?.status || (hour >= 21 ? 'Overdue' : 'Pending'),
        )
      }
  }
  if (sec || tech) {
    const audit = page('Audit log', 'Recorded server actions · newest first')
    for (const x of items('Audit').reverse())
      row(audit, x.action, name(x.actor) + ' · ' + x.role, date(x.at), {
        Record: x.target,
      })
    if (tech) {
      const p = page(
        'Infrastructure',
        'Service checks and manually recorded billing limits.',
      )
      const services = [
        'Database',
        'Object storage',
        'Authentication',
        'Email delivery',
        'Redis',
        'Realtime',
        'CDN',
        'Backend',
        'Cloudflare Workers',
        'Backblaze private files',
        'Backblaze public assets',
        'Backups',
      ]
      act(
        p,
        'quota',
        'Record allowance',
        [
          F('service', 'Resource', services),
          F('unit', 'Unit'),
          F('used', 'Used', 'money'),
          F('limit', 'Allowance', 'money'),
        ],
        (v) => {
          check(v.limit > 0, 'Allowance must be positive')
          add('Quota', { ...v, e: null })
        },
      )
      // Keep different units separate (e.g. Redis commands and storage).
      const latest = new Map()
      for (const x of rows) {
        if (x.kind !== 'Quota' || !services.includes(x.service) || !x.unit ||
            !(x.limit>0) || !Number.isFinite(x.used)) continue
        const key = x.service + '/' + x.unit.trim().toLowerCase()
        if (!latest.has(key) || x.at >= latest.get(key).at) latest.set(key,x)
      }
      for (const x of [...latest.values()].sort((a,b)=>b.at-a.at)) {
        const t = x.service
        const n = Math.floor((x.used * 1000) / x.limit)/10
        const r = row(
          p,
          t,
          x.used / 100 + ' / ' + x.limit / 100 + ' ' + x.unit + ' · ' + date(x.at),
          n +
            '% · ' +
            (n >= 90 ? 'Critical' : n >= 70 ? 'Warning' : 'Within allowance'),
          { Source: 'Manual reading', Entered: date(x.at) },
        )
        r.progress = Math.min(n, 100)
      }
      const activity = page(
        'System activity',
        'Recent server activity across this event.',
      )
      for (const a of items('Audit').slice(-100).reverse())
        row(activity, a.action, a.role, date(a.at))
      metric('Open incidents',items('Record').filter(x=>x.role===IT && x.category==='Incident' && x.status!=='Completed').length,'Technical operations')
      metric('Pending invitations',items('Invitation').filter(x=>x.status==='Pending').length,'Awaiting activation')
      metric(
        'Open tickets',
        items('Ticket').filter((t) => t.status === 'Open').length,
        'Support',
      )
      metric('Members', members.length, 'Active in event')
    }
  }
  if (fin) {
    const queue = page(
      'Review queue',
      'Open a record category to approve or request changes.',
    )
    for (const [kind, p] of [
      ['Registration', 'Registrations'],
      ['Expense', 'Expenses'],
      ['Sponsorship', 'Sponsorship'],
      ['Transfer', 'Carry-forward'],
    ]) {
      for (const r of items(kind).filter((x) => x.status === 'Pending'))
        row(
          queue,
          r.name || r.title || by(r.to)?.name || kind,
          kind,
          rupee(r.amount),
        ).jump = p
    }
  }
  if (sec) {
    metric('Verified delegates', approved.length, 'Event registrations')
    metric('Available funds', rupee(bank.available), 'Excludes fundraising')
    metric(
      'Active departments',
      departments.filter((d) => members.some((m) => m.roles.includes(d)))
        .length,
      'Of 12 USGs',
    )
    metric(
      'Pending reviews',
      items('Registration')
        .concat(items('Expense'), sponsors, items('Application'))
        .filter((x) => x.status === 'Pending').length,
      'Across departments',
    )
  }
  if (del) {
    metric('Delegate ID', idFor(mine, DEL), 'Registration desk')
    metric(
      'Committee',
      committee(reg?.committee)?.name || 'Awaiting allotment',
      reg?.portfolio,
    )
    metric('Payment', reg?.status || 'Awaiting review', rupee(reg?.amount || 0))
  }
  if (ca) {
    metric('Verified referrals', count(user), 'Paid registrations')
    metric(
      'Milestones',
      [10, 15, 20].filter((n) => count(user) >= n).length + ' / 3',
      'Reward eligibility',
    )
    metric('Referral code', code('REF', mine.id), 'Share with applicants')
  }
  if (da || bh) {
    metric('Verified delegates', approved.length, 'Registration')
    metric('Allotted', approved.filter((x) => x.committee).length, 'Portfolios')
    metric('Committees', committees.length, 'This event')
  }
  if (eb) {
    metric(
      'Committees',
      assignments.filter((x) => x.user === user).length,
      'Assigned',
    )
    metric(
      'Delegates',
      pages['Committee roster']?.rows.length || 0,
      'Your committees',
    )
    metric(
      'Papers',
      pages['Paper submissions']?.rows.length || 0,
      'All versions',
    )
  }
  if (sp) {
    metric('Sponsors', sponsors.length, 'Pipeline')
    metric(
      'Received',
      rupee(
        sponsors
          .filter((x) => x.status === 'Approved')
          .reduce((a, b) => a + b.amount, 0),
      ),
      'Verified',
    )
  }
  if (ch) {
    metric(
      'Ambassadors',
      members.filter((m) => m.roles.includes(CA)).length,
      'Appointed',
    )
    metric(
      'Applications',
      items('Application').filter((x) => x.status === 'Pending').length,
      'Awaiting review',
    )
  }
  if (!tech && desks[role])
    for (const category of desks[role])
      metric(
        category,
        pages[role].rows.filter((r) => r.meta.startsWith(category + ' ·'))
          .length,
        'Records',
      )
  if (!metrics.length) metric('Events', events.length, 'Available')
  for (const [p, msg] of alerts)
    row(notifications, msg, today, 'Pending').jump = p
  // The revision check on POST serializes competing tabs and devices.
  if (popups.length && event.status !== 'Archived')
    act({buttons: []}, 'claimPopups', 'Show reminders',
      [F('ids', 'Reminders', { multi: popups.map(x => x.id) })], ({ids}) => {
        const receipts = new Set([...shown, ...ids])
        const update = {popupIds: [...receipts].filter(id => pendingIds.has(id))}
        if (ids.includes('report:' + today))
          update.reportPopup = {...mine.reportPopup, [role]: today}
        edit(mine, update)
      })
  const priority = sec
    ? [
        'Members',
        'Event settings',
        'Ledger',
        'Tasks',
        'Daily reports',
        'Reporting status',
        'Registration desk',
        'Audit log',
      ]
    : fin
      ? [
          'Review queue',
          'Income breakdown',
          'Registrations',
          'Expenses',
          'Sponsorship',
          'Fundraising',
          'Carry-forward',
          'Ledger',
        ]
      : da
        ? ['Registrations', 'Committees', 'Academic resources']
        : del
          ? [
              'Committees',
              'Academic resources',
              'Paper submissions',
              'My registration',
              'Partners',
            ]
          : eb
            ? ['Paper submissions', 'Committee roster', 'Committees']
            : ch
              ? ['CA applications', 'Referrals']
              : ca
                ? ['Referrals', 'Tasks']
                : bh
                  ? ['Board assignments', 'Committees']
                  : sp
                    ? ['Sponsorship', 'Partners']
                    : tech
                      ? ['Infrastructure', role, 'Support', 'Account support', 'System activity', 'Audit log']
                      : staff
                        ? [role, 'Tasks']
                        : ['All events', 'My registration', 'CA applications']
  const order = [...new Set([...priority, ...Object.keys(pages)])].filter(
    (k) => pages[k],
  )
  const progress = sec
    ? departments
        .map((title) => {
          const group = items('Task').filter(
            (t) =>
              t.role === title ||
              (secret.includes(t.role) &&
                members
                  .find((m) => m.user === t.user)
                  ?.roles.find((r) => departments.includes(r)) === title),
          )
          return {
            title,
            total: group.length,
            done: group.filter((x) => x.status === 'Completed').length,
          }
        })
        .filter((x) => x.total)
    : []
  return {
    registrationOpen: windowOpen,
    view: {
      progress,
      popups: event.status === 'Archived' ? [] : popups,
      onboarding: onboarding.buttons[0],
      id: user,
      me: me.name,
      role,
      events,
      event: ev,
      order,
      pages,
      metrics,
      alerts,
      unread:
        notes.filter((n) => !n.read?.includes(user)).length + alerts.length,
      sec,
      tech,
      priority: priority.filter((k) => pages[k]),
      staff,
      active,
      idCard: mine ? idFor(mine, role) : null,
      today,
    },
    apply,
    activationTargets,
    files,
  }
}
