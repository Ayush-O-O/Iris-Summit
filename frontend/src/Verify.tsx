import {useState,useRef,useEffect} from 'react'
import {Stamp} from './Contact'

const date=(value:number)=>new Date(value).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})
function Impression({checked,serial}:{checked:number,serial:string}){
 return <svg className="impression" role="img" aria-label={'Verified on '+date(checked)} viewBox="0 0 368 178">
  <defs><filter id="inkWear"><feTurbulence baseFrequency=".42" numOctaves="3" result="grain"/>
   <feColorMatrix in="grain" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.6 0 0 0 0.37"/>
   <feComposite in="SourceGraphic" operator="in"/></filter></defs>
  <g filter="url(#inkWear)" fill="currentColor" stroke="none" fontFamily="monospace" fontWeight="bold">
   <path d="M5 5H363V173H5Z" fill="none" stroke="currentColor" strokeWidth="5"/>
   <path d="M12 12H356V166H12Z M20 52H348M20 127H348" fill="none" stroke="currentColor" strokeWidth="2"/>
   <text x="22" y="39" fontSize="21" letterSpacing="3">IRIS SUMMIT</text>
   <text x="345" y="38" textAnchor="end" fontSize="12">★ SECRETARIAT ★</text>
   <text x="186" y="113" textAnchor="middle" fontFamily="Arial,sans-serif" fontSize="66" fontWeight="900" letterSpacing="4">VERIFIED</text>
   <text x="22" y="153" fontSize="18">{date(checked).toUpperCase()}</text>
   <text x="345" y="152" textAnchor="end" fontSize="14">REG. № {serial.slice(-8)}</text>
  </g>
 </svg>
}
type RecordData={status:string,code:string,event:string,name:string,title:string,issued?:number,checked:number,office?:string}
export function Verify(){
 const [result,set]=useState<RecordData|null>(null),[note,say]=useState(''),[busy,wait]=useState(false)
 const output=useRef<HTMLElement>(null),seq=useRef(0)
 function reset(){seq.current++;set(null);say('');wait(false)}
 async function lookup(kind:string,code:string){
  reset()
  const id=seq.current
  wait(true)
  try{
   const res=await fetch('/api/verify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,code})})
   const data=res.ok?await res.json():null
   if(id!==seq.current)return
   if(!res.ok)say(res.status===429?'Too many checks. Try again in ten minutes.':'The registry is unavailable. Please try again shortly.')
   else if(data?.status==='revoked')say('Revoked. This credential is no longer valid.')
   else if(['verified','past'].includes(data?.status))set(data)
   else say('No matching record. Check the full ID and the section you used.')
  }catch{if(seq.current===id)say('Unable to reach the registry. Check your connection and try again.')}
  finally{if(seq.current===id)wait(false)}
 }
 useEffect(()=>{const ref=location.hash.slice(1);if(/^IRIS-CERT-[A-F0-9]{12}$/.test(ref)){(document.getElementById("document") as HTMLInputElement).value=ref;lookup("document",ref)}},[])
 useEffect(()=>{if(result||note)output.current?.focus()},[result,note])
 return <main className="irisDesk registry">
  <div className="rail">IRIS Summit <span className="ticks"/> Credential registry</div>
  <section className="correspond deskHead"><div><small>Office of the Secretariat</small>
   <h1>Verify a <i>credential.</i></h1>
   <p>Check a delegate ID or an official document against the IRIS Summit register.</p>
  </div><Stamp/></section>
  <section className="correspond searches">
   {['delegate','document'].map((kind,i)=><form key={kind} onChange={reset} onSubmit={e=>{e.preventDefault();lookup(kind,String(new FormData(e.currentTarget).get('code')).trim())}}>
    <small>0{i+1}　/　{i?'Issued documents':'Delegate register'}</small>
    <h2>{i?'Document':'Delegate'} <i>{i?'reference.':'ID.'}</i></h2>
    <p>{i?'Use the reference printed on a certificate, appointment letter or recommendation letter.':'Enter the event-specific ID shown in the Delegate Portal.'}</p>
    <label htmlFor={kind}>{i?'Document reference':'Delegate ID'}</label>
    <input id={kind} required pattern=".*\S.*" name="code" autoComplete="off" maxLength={100} placeholder={i?'IRIS-CERT-…':'IRIS-…-DEL-…'}/>
    <button className={i?'outline':'accent'} disabled={busy}>Verify {kind} ↗</button>
   </form>)}
  </section>
  <section className="registryOutput" aria-live="polite" tabIndex={-1} ref={output}>
   {busy?'Checking the register…':note||result&&<article className="correspond">
    <div><small>Registry extract　/　{result.status==='past'?'Past delegate':'Verified'}</small>
     <h2>{result.title}</h2>
     <dl>{[['Name',result.name],['Conference',result.event],['Reference',result.code],['Issued',result.issued&&date(result.issued)],['Issuing office',result.office]].map(([k,v])=>v?<div key={k}><dt>{k}</dt><dd>{v}</dd></div>:null)}</dl>
    </div><Impression checked={result.checked} serial={result.code}/>
   </article>}
  </section>
 </main>
}
