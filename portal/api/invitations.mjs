import { emailLayout, escape } from './email-layout.mjs'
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
function invitation(i, event, origin, useDomainMail) {
  const url = origin + '/portal'
  const roles = i.roles.join(' · ')
  const intro = 'You’re invited to join the team for ' + event + '.'
  const instructions = 'Use this email address to request a code. Enter it in the portal, choose a password and select Verify and continue.'
  const notice = 'Never share your verification code. If you weren’t expecting this invitation, you can ignore it.'
  const sender = useDomainMail
    ? { name: 'IRIS Secretariat', email: 'secretariat@irissummit.online' }
    : { name: 'IRIS Summit', email: 'iris.summit.27@gmail.com' }
  const replyTo = useDomainMail ? { name: 'IRIS Summit', email: 'contact@irissummit.online' } : sender
  return {
    sender, replyTo, to: [{email: i.email}], subject: 'Your IRIS Summit invitation',
    textContent: ['Hello ' + i.name + ',', intro, 'Your roles — ' + roles,
      'Activate your account at ' + url + '?mode=activate', instructions,
      'Already have a password? Sign in at ' + url, notice, 'Questions? ' + replyTo.email].join('\n\n'),
    htmlContent: emailLayout({
      origin, support: replyTo.email, heading: 'Your team invitation',
      content: `<p>Hello ${escape(i.name)},</p><p>${escape(intro)}</p>
        <p style="padding:15px;background:#F7E7CE;border-left:4px solid #D58A94"><b>Your roles</b><br>${escape(roles)}</p>
        <p>${instructions}</p>`,
      button: 'Activate account',
      after: `Already have a password? <a href="${escape(url)}" style="color:#783647">Sign in</a>`,
      notice,
    }),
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
