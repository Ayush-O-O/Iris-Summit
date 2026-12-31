import { uid, need } from './roles.mjs'

const labels = {
  sending: 'Sending…', accepted: 'Accepted by Brevo', delivered: 'Delivered',
  deferred: 'Delivery delayed', bounced: 'Delivery failed · bounced',
  blocked: 'Delivery failed · blocked', rejected: 'Send failed · check Brevo sender and settings',
  missing: 'Not sent · configure Brevo API key', invalid: 'Not sent · check portal URL',
  limited: 'Not sent · rate limited', unknown: 'Send unconfirmed · check Brevo logs',
  unavailable: 'Not sent · service unavailable',
}
export function mailLabel(mail, now = Date.now()) {
  if (!mail) return 'No email recorded'
  if (mail.state === 'sending' && now - mail.at >= 60000) return labels.unknown
  return labels[mail.state] || labels.unknown
}
export function startMail(now, previous) {
  need(!previous || now - previous.at >= 60000, 'Wait one minute before resending.', 429)
  return { attempt: uid(), at: now, state: 'sending' }
}
const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
function invitation(i, event, origin, useDomainMail) {
  const url = origin + '/portal'
  const roles = i.roles.join(' · ')
  const intro = 'You’re invited to join ' + event + '.'
  const instructions = 'Open the portal, choose Activate and enter this email address. Select Send or resend code, then enter the code and choose a password. If you already have a password, sign in instead.'
  const sender = useDomainMail
    ? { name: 'IRIS Secretariat', email: 'secretariat@irissummit.online' }
    : { name: 'IRIS Summit', email: 'iris.summit.27@gmail.com' }
  const replyTo = useDomainMail ? { name: 'IRIS Summit', email: 'contact@irissummit.online' } : sender
  return {
    sender, replyTo, to: [{email: i.email}], subject: 'Your IRIS Summit invitation',
    textContent: ['Hello ' + i.name + ',', intro, 'Positions — ' + roles, instructions, url, 'Keep your verification code private.'].filter(Boolean).join('\n\n'),
    htmlContent: `<div style="padding:24px 10px;background:#FAF8F5;color:#1E1E24;font:16px/1.55 Arial,sans-serif">
      <div style="max-width:520px;margin:auto;background:white;border-top:5px solid #D58A94">
      <div style="background:#1E1E24;color:#F7E7CE;padding:20px 24px;font:26px Georgia,serif">IRIS Summit</div>
      <div style="padding:24px"><p>Hello ${escape(i.name)},</p><h1 style="font:26px Georgia,serif">${escape(intro)}</h1>
      <p style="background:#F7E7CE;padding:14px"><b>Your positions</b><br>${escape(roles)}</p>
      <p>${instructions}</p>
      <a href="${escape(url)}" style="display:inline-block;background:#803849;color:white;padding:12px 20px;border-radius:6px">Open IRIS Portal</a>
      <p style="font-size:13px">Keep your verification code private. If you weren’t expecting this invitation, you can ignore it or reply to the IRIS Secretariat.</p></div></div></div>`,
  }
}
const endpoint = 'https://api.brevo.com/v3/smtp/'
export function brevo(env, limit, request = fetch) {
  const headers = { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' }
  return {
    async send(i, event) {
      if (!env.BREVO_API_KEY) return {state:'missing'}
      if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(env.APP_ORIGIN || '')) return {state:'invalid'}
      try {
        await limit('member-invite', i.email, 3, 600)
      } catch (err) {
        return {state:err.status === 429 ? 'limited' : 'unavailable'}
      }
      const response = await request(endpoint + 'email', {
        method:'POST', headers, signal:AbortSignal.timeout(8000), redirect:'manual',
        body:JSON.stringify(invitation(i, event, env.APP_ORIGIN, env.IRIS_DOMAIN_MAIL === '1')),
      })
      if (response.status === 429) return {state:'limited'}
      if (!response.ok) return {state:response.status >= 500 ? 'unknown' : 'rejected'}
      const {messageId} = await response.json()
      return typeof messageId === 'string' && messageId ? {state:'accepted', messageId} : {state:'unknown'}
    },
    async check(i) {
      if (!env.BREVO_API_KEY) throw Error()
      const query = new URLSearchParams({messageId:i.mail.messageId})
      const response = await request(endpoint + 'statistics/events?' + query, {
        headers, signal:AbortSignal.timeout(6000), redirect:'manual',
      })
      if (!response.ok) throw Error()
      const {events} = await response.json()
      const eventsForAttempt = events.filter(e => e.messageId === i.mail.messageId &&
        e.email?.toLowerCase() === i.email).map(e => e.event.toLowerCase())
      if (eventsForAttempt.some(e => ['hardbounce','hardbounces','invalid'].includes(e))) return 'bounced'
      if (eventsForAttempt.some(e => ['blocked','error','failed'].includes(e))) return 'blocked'
      if (eventsForAttempt.includes('delivered')) return 'delivered'
      if (eventsForAttempt.some(e => ['softbounce','softbounces','deferred'].includes(e))) return 'deferred'
      return i.mail.state
    },
  }
}

// Send only after the authorized change commits. Never repeat a provider call
// when an unrelated workspace update races the status write.
export async function finishMail(store, identity, i, event, revision, checking) {
  let result
  try {
    result = checking ? {state:await store.mailer.check(i)} :
      store.mailer ? await store.mailer.send(i, event) : {state:'missing'}
  } catch {
    if (checking) return 'Could not check Brevo. Previous status retained.'
    result = {state:'unknown'}
  }
  const mail = {...i.mail, ...result}
  const message = 'Invitation email · ' + mailLabel(mail)
  try {
    try {
      await store.save(revision, [{...i, mail}])
    } catch (err) {
      if (err.status !== 409) throw err
      const {rows, rev} = await store.load(identity, i.e)
      const current = rows.find(r => r.kind === 'Invitation' && r.id === i.id)
      if (current?.status !== 'Pending' || current.mail?.attempt !== mail.attempt ||
          current.mail?.checkId !== mail.checkId) return 'Invitation changed. Refresh to check its status.'
      await store.save(rev, [{...current, mail}])
    }
    return message
  } catch {
    return message + '. Status not saved. Check Brevo before resending.'
  }
}
