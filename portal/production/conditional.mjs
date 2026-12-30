import {createHash} from 'node:crypto'

// The tag is a validator only. It never grants access or supplies data to a new session.
export function viewTag(identity,event,role,revision,now=Date.now()) {
  if (!identity?.subject || !identity.email || !role || !Number.isSafeInteger(revision) || revision<0) return null
  // Bound time-dependent labels, including the 21:00 IST reporting cutoff.
  const window = Math.floor((now+19800000)/300000)
  return createHash('sha256').update(JSON.stringify([
    'iris-view-v1',identity.subject,identity.email,event||null,role,revision,window
  ])).digest('hex')
}
export async function unchanged(req,store,identity) {
  const tag=req.headers.get('x-iris-view')
  if(req.method!=='GET' || !/^[a-f0-9]{64}$/.test(tag||''))return false
  const url=new URL(req.url)
  if(url.pathname!=='/api/portal')return false
  const {event,role}=Object.fromEntries(url.searchParams)
  if(!event || !role)return false
  try{return tag===viewTag(identity,event,role,await store.revision())}
  catch{return false}
}
