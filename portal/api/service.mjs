import {seedProfiles,canEditTeam} from './website.mjs'
import {requestOrigin} from '../../lib/request-origin.mjs'
import { unchanged, viewTag } from '../production/conditional.mjs'
import { finishMail } from './invitations.mjs'
import { workspace } from './portal.mjs'
import { uid, code, need, check } from './roles.mjs'
export function connect(rows, identity, first) {
  const { email, subject, name } = identity
  need(subject && email, 'Please sign in.', 401)
  let me = rows.find((x) => x.kind === 'User' && x.identity === subject)
  const changed = []
  if (!me) {
    me = rows.find((x) => x.kind === 'User' && x.email === email)
    need(!me?.identity, 'Email already linked')
    const id = uid()
    if (!me) {
      me = {
        kind: 'User',
        id,
        email,
        name: name || rows.find(r => r.kind === 'Invitation' && r.email === email &&
          r.status === 'Pending')?.name || email.split('@')[0],
        login: code('U', id),
        status: 'Active',
      }
      rows.push(me)
    }
    me.identity = subject
    changed.push(me)
  }
  need(me.status === 'Active', 'Account disabled')
  if (!rows.some((x) => x.kind === 'Event')) {
    need(first, 'The owner must initialise this workspace first.')
    changed.push(
      {
        id: 'prism',
        kind: 'Event',
        name: 'IRIS Prism',
        slug: 'PRISM',
        status: 'Draft',
        fee: 0,
        ca: 'Closed',
      },
      {
        id: uid(),
        kind: 'Member',
        user: me.id,
        e: 'prism',
        roles: ['Founder'],
        status: 'Active',
      },
    )
  }
  for (const i of rows.filter(
    (t) =>
      t.kind === 'Invitation' && t.email === email && t.status === 'Pending',
  )) {
    const m = rows.find(
      (t) => t.kind === 'Member' && t.user === me.id && t.e === i.e,
    )
    if (m) continue
    i.status = 'Activated'
    changed.push(i, {
      id: uid(),
      kind: 'Member',
      e: i.e,
      user: me.id,
      roles: i.roles,
      status: 'Active',
    })
  }
  return { me, changed }
}
export async function uploadInfo(file) {
  if (!file?.size) return
  check(file.size <= 15 * 1024 ** 2, 'Maximum file size is 15 MB')
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer()),
    sig = String.fromCharCode(...head)
  let type = sig.startsWith('%PDF-')
    ? 'application/pdf'
    : sig.startsWith('\x89PNG\r\n\x1a\n')
      ? 'image/png'
      : sig.startsWith('\xff\xd8\xff')
        ? 'image/jpeg'
        : sig.startsWith('RIFF') && sig.endsWith('WEBP')
          ? 'image/webp'
          : ''
  if (
    !type &&
    sig.startsWith('PK\x03\x04') &&
    /\.docx$/i.test(file.name) &&
    file.size <= 5242880
  ) {
    const data = await file.text()
    if (
      data.includes('word/document.xml') &&
      data.includes('[Content_Types].xml') &&
      !data.includes('vbaProject.bin')
    )
      type =
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
  check(type, 'Select a valid PDF, DOCX, JPEG, WebP or PNG file.')
  return { key: uid(), name: file.name.slice(-100), type, size: file.size }
}
export const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'private,no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
export async function handle(
  req,
  store,
  identity,
  first = false,
  local = false,
) {
  const url = new URL(req.url)
  need(['GET', 'POST'].includes(req.method))
  if (req.method === 'POST') {
    // Next can normalize loopback addresses to localhost internally.
    // Use the same trusted external origin as the outer route check.
    const expectedOrigin = requestOrigin(req.url, process.env) || url.origin
    need(req.headers.get('origin') === expectedOrigin,
      'Portal address mismatch. Open the URL configured in APP_ORIGIN.', 403)
    need(req.headers.get('x-iris') === 'portal', 'Missing portal request header.', 403)
  }
  if (await unchanged(req,store,identity))
    return new Response(null,{status:204,headers:{'Cache-Control':'private, no-store'}})
  const scope = Object.fromEntries(url.searchParams)
  const { rows, rev } = await store.load(identity, scope.event)
  const { me, changed } = connect(rows, identity, first)
  if (changed.length) {
    await store.save(rev, changed)
    // A new invitation may change the default event. Re-resolve it after commit.
    if (changed.some(r => r.kind === 'Member')) return handle(req, store, identity, first, local)
    for (const r of changed) if (!rows.includes(r)) rows.push(r)
  }
  const now = Date.now()
  let seed
  if(store.roster && !rows.some(x=>x.kind==='TeamDirectory') &&
    rows.some(x=>x.kind==='Member' && x.user===me.id && x.e==='prism' && x.status==='Active' && x.roles.some(canEditTeam))){
    try {seed=seedProfiles(await store.roster())} catch {console.warn('Roster seed unavailable')}
  }
  const portal = workspace(rows, me.id, scope, now, process.env.IRIS_WORKER_STAGE === '1',seed, process.env.IRIS_EVENT_REGISTRATION === '1')
  const revision = rev + (changed.length ? 1 : 0)
  if (url.pathname === '/api/file') {
    const f = portal.files.get(url.searchParams.get('key'))
    need(f && (process.env.IRIS_WORKER_STAGE !== '1' || f.documentArt || f.staged))
    const body = await store.get(f.key)
    need(body, 'File unavailable', 404)
    return new Response(body, {
      headers: {
        'Content-Type': f.type,
        'Content-Disposition':
          (f.type.startsWith('image/') ? 'inline' : 'attachment') +
          "; filename*=UTF-8''" +
          encodeURIComponent(f.name),
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private,no-store',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    })
  }
  need(url.pathname === '/api/portal', 'Unknown route', 404)
  if (req.method === 'POST') {
    check(
      Number(req.headers.get('content-length') || 0) < 16 * 1024 ** 2,
      'Upload too large',
    )
    const data = await req.formData(),
      file = data.get('file'),
      meta = await uploadInfo(file)
    const action = String(data.get('key') || '')
    if (action === 'register') need(portal.registrationOpen, 'Public registration is closed.')
    if (process.env.IRIS_WORKER_STAGE === '1') {
      if (action.startsWith('manual:')) need(action === 'manual:Paid', 'Unavailable during staging.')
      if (meta) need(['promo','teamAdd','caAdd','pageCopy','campaignQR','campaignPoster','paymentSetup','design','publishAsset','profile','paper','fix','register','manual:Paid','reserve'].includes(action)
        || /^(art|teamEdit|caEdit|fixManual|payment):/.test(action) || (portal.view.tech && /^record(:|$)/.test(action)), 'This file type is unavailable during staging.')
    }
    const expected = Number(data.get('rev'))
    const fresh = store.register && data.get('key') === 'register' &&
      !rows.some(r => r.kind === 'Registration' && r.user === me.id && r.e === portal.view.event?.id)
    need(
      expected === revision || (fresh && Number.isSafeInteger(expected) && expected > 0 && expected < revision),
      'Workspace changed. Refresh and review before saving.',
      409,
    )
    const changes = portal.apply(
      data.get('key'),
      JSON.parse(data.get('values')),
      meta,
    )
    const asset = changes.find(r => r.kind === 'PublicAsset')
    if(meta?.type.startsWith("image/") && /^(profile$|promo$|art:|teamAdd$|caAdd$|teamEdit:|caEdit:|pageCopy$|campaignPoster$)/.test(action) && (asset || changes.some(r=>r.file?.key===meta.key)))
      await store.lifecycle?.("track",asset?.objectKey || meta.key)
    if (asset) await store.putMedia(asset.objectKey, file)
    const write = meta && changes.some((r) => r.file?.key === meta.key)
    if (write) await store.put(meta.key, file)
    try {
      if (fresh) await store.register(expected, changes)
      else await store.save(revision, changes)
    } catch (err) {
      // A timeout can follow a successful commit. Never delete on this path.
      if (write || asset) console.warn(JSON.stringify({ event: 'upload_reconcile', key: asset?.objectKey || meta.key }))
      throw err
    }
    // The action and its audit row have committed. The code never enters a stored view.
    if (portal.activationTargets.has(action)) {
      const recipient = portal.activationTargets.get(action)
      need(store.issueActivation, 'Activation service unavailable.',503)
      const activationCode = await store.issueActivation(identity.subject, recipient)
      return json({ok:true, activationCode, recipient})
    }
    const key = data.get('key')
    const invitation = changes.find(r => r.kind === 'Invitation' && r.status === 'Pending')
    if (invitation && /^(invite$|resend:|delivery:)/.test(key)) {
      const message = await finishMail(store, identity, invitation, portal.view.event.name,
        revision + 1, key.startsWith('delivery:'))
      return json({ok:true, message})
    }
    return json({ ok: true })
  }
  const assets = portal.view.pages['Public assets']
  if (assets && portal.view.role === 'Founder' && store.mediaIssue) {
    const issue = store.mediaIssue()
    if (issue) assets.hint = issue
  }
  const tag = viewTag(identity,portal.view.event?.id,portal.view.role,revision,now)
  return json({ ...portal.view, revision, local, viewTag:tag })
}
export function failure(err) {
  return json(
    {
      error: err.status
        ? err.message
        : 'Could not complete this request. Please retry.',
    },
    err.status || 500,
  )
}
