import React, {useEffect,useState} from 'react'

const bytes = n => n < 1024 ? n+' B' : n < 1048576 ? (n/1024).toFixed(1)+' KiB' : (n/1048576).toFixed(2)+' MiB'
const fmt = n => n.toLocaleString('en-IN')
const time = at => new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',timeZone:'Asia/Kolkata'})+' IST'
const labels={ok:'Checked',empty:'No sample',setup:'Setup',failed:'Check failed',denied:'Access denied',off:'Polling',info:'Recorded',none:'No record',stale:'Stale'}
function Reading({name,state='ok',value,children}){
 return <div className="reading">
   <div><b>{name}</b><span data-health={state}>{labels[state]}</span></div>
   <strong>{value}</strong>
   <p>{children}</p>
 </div>
}

function Recovery({result}){
 const {backupRun:b,restoreRun:r,backup:manual}=result
 const state=[b,r].find(x=>x?.state==='failed')?'failed':
   [b,r].some(x=>x?.state==='stale')?'stale':b?.state==='ok'&&r?.state==='ok'?'ok':'none'
 const detail=(run,success)=>{
   if(!run||run.state==='none')return 'No report'
   if(!run.at)return 'Read failed'
   return (run.state==='failed'?'Failed':run.state==='stale'?'Stale':success)+' · '+time(run.at)
 }
 return <Reading name="Recovery" state={state} value={b?.state==='ok'?'Archive checked':b?.state==='stale'?'Backup overdue':b?.state==='failed'&&b.at?'Backup failed':'Backup unverified'}>
   Archive · {detail(b,'Verified')}<br/>Restore · {detail(r,'Passed')}
   {manual&&<><br/>Manual note · {manual}</>}
 </Reading>
}
export default function Capacity({query,connected}){
 const [result,set]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(true),[tick,next]=useState(0)
 useEffect(()=>{
  let controller,closed=false
  async function refresh(){
   if(controller||closed)return
   controller=new AbortController()
   const timer=setTimeout(()=>controller?.abort(),14000)
   wait(true)
   const start=performance.now()
   try{
    const res=await fetch('/api/telemetry?'+query,{headers:{'X-Iris':'portal'},cache:'no-store',signal:controller.signal})
    if(!res.ok)throw Object.assign(Error(),{status:res.status})
    const data=await res.json()
    if(!data.counts||!data.at)throw Error()
    if(!closed){set({...data,elapsed:Math.round(performance.now()-start)});warn('')}
   }catch(e){
    if(closed)return
    if([401,403].includes(e.status))set(null)
    warn(e.status===403?'Technical access is required for this event.':e.status===401?'Sign in again to view readings.':e.status===429?'Too many checks. Wait one minute.':'Readings could not be refreshed.')
   }finally{
    clearTimeout(timer)
    controller=null
    if(!closed)wait(false)
   }
  }
  refresh()
  const id=setInterval(()=>{if(!document.hidden)refresh()},60000)
  return ()=>{closed=true;controller?.abort();clearInterval(id)}
 },[query,tick])
 const {counts:c,cache,mail,assets,privateFiles,worker}=result||{}
 return <section className="monitor" aria-label="Service readings" aria-busy={busy}>
  <div className="monitor-head">
   <div><h2>Service readings</h2><p aria-live="polite">{result?'Checked '+time(result.at)+' · Every minute':busy?'Checking services…':'No current readings'}</p></div>
   <button className="outline" onClick={()=>next(n=>n+1)} disabled={busy}>{busy?'Checking…':'Refresh readings'}</button>
  </div>
  {error&&<p role="alert">{error} {result&&'Showing the last successful check.'}</p>}
  {busy&&!result&&<div className="refresh-rows" role="status"><div/><div/><div/></div>}
  {result&&<div className="reading-grid">
   <Reading name="Supabase · Database" value={bytes(c.dbBytes)}>Project size · {fmt(c.rows)} event records · {result.databaseMs} ms</Reading>
   <Reading name="Supabase · Auth" value={c.linked+' / '+c.members+' linked'}>Active members · {c.pending} pending invitations</Reading>
   <Reading name="Private Realtime" state={connected?'ok':'off'} value={connected?'Connected':'Every 60 seconds'}>{fmt(c.signals)} event signals in 24 hours</Reading>
   <Reading name="Backblaze · Private" state={privateFiles.state} value={bytes(c.privateBytes)}>{c.privateCount} referenced files · {c.proofs} registration proofs · {c.papers} submitted papers{privateFiles.state==='failed'?' · Sample file unreachable':''}</Reading>
   <Reading name="Backblaze · Assets" state={assets.state} value={c.assets+' public '+(c.assets===1?'asset':'assets')}>{assets.state==='ok'?'Latest asset reachable · '+assets.ms+' ms':assets.state==='empty'?'No asset to check yet':'Check the assets bucket and key permissions.'}</Reading>
   <Reading name="Upstash · Redis" state={cache.state} value={cache.state==='ok'?cache.ms+' ms':'Unavailable'}>{cache.state==='ok'?fmt(cache.keys)+' database keys · Ping and key count':'Check the Redis connection and permissions.'}</Reading>
   <Reading name="Brevo · Email" state={mail.state} value={mail.state==='ok'?fmt(mail.delivered)+' delivered':'Stats unavailable'}>{mail.state==='ok'?fmt(mail.requests)+' requests · Account, past day':'Check Brevo transactional email read access.'}</Reading>
   <Reading name="Cloudflare · Worker" state={worker.state} value={worker.state==='ok'?fmt(worker.requests)+' requests':result.elapsed+' ms'}>{worker.state==='ok'?fmt(worker.errors)+' errors · '+fmt(worker.subrequests)+' subrequests · 24 hours':'Full dashboard check time · '+(worker.state==='setup'?(worker.missing==='account'?'Account ID missing.':worker.missing==='token'?'Analytics token missing.':'Connect Analytics for request totals.'):'Analytics unavailable.')}</Reading>
   <Recovery result={result}/>
  </div>}
  {result&&<p className="monitor-note">B2 checks read metadata for one file per bucket. Totals cover event references and member photos. {fmt(c.actions)} event actions in 24 hours.</p>}
 </section>
}
