import {publicWindow} from '../../../portal/api/window.mjs'
export async function GET() {
  const {SUPABASE_URL, SUPABASE_SECRET_KEY} = process.env
  try {
    if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) throw Error()
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/iris_v4_prism', {
      method:'POST', headers:{apikey:SUPABASE_SECRET_KEY,'Content-Type':'application/json'},
      body:'{}', cache:'no-store', signal:AbortSignal.timeout(5000)
    })
    if (!r.ok) throw Error()
    return Response.json(publicWindow(await r.json()),{headers:{'Cache-Control':'public,s-maxage=30'}})
  } catch {
    return Response.json({error:'Registration status unavailable.'},{status:503})
  }
}
