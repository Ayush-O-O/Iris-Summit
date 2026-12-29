import {useEffect,useState,type FormEvent} from 'react'
import {startTimer} from './timer.js'
import {committees} from './committees'
export function Prism(){
 const [phase,setPhase] = useState<'unknown'|'open'|'soon'|'closed'>('unknown')
 useEffect(()=>{
   const controller=new AbortController()
   fetch('/api/events',{signal:controller.signal}).then(async r=>{
     if(!r.ok)return
     const data=await r.json()
     setPhase(data.open?'open':data.upcoming?'soon':'closed')
   }).catch(()=>{})
   return ()=>controller.abort()
 },[])
 useEffect(startTimer,[])
 return <main className="prism">
 <section className="opening">
  <div>
   <small>Event 01　 /　 {phase==='open'?'Registrations open':phase==='closed'?'Registrations closed':phase==='soon'?'Registration coming soon':'Delegate access'}</small>
   <h1>IRIS<br/><i>Prism</i></h1>
   <p className="lead">IRIS Prism opens the IRIS Summit series online. Take a position, negotiate with fellow delegates and draft a resolution together.</p>
   <div className="prismLinks">
    <a className="cta" href={phase==='soon'?'#interest':'/portal/index.html?entry=prism'}>{phase==='soon'?'Join interest list ↓':phase==='open'?'Register for Prism ↗':'Delegate portal ↗'}</a>
    <a href="#committees">Committees <span>↓</span></a>
    <a href="/assets/dossier.txt" download>Delegate dossier <span>↓</span></a>
    <a href="/events">All events <span aria-hidden="true" style={{fontFamily:"monospace"}}>↗</span></a>
   </div>
  </div>
  <div className="studio">
   <div className="dial">
    <svg viewBox="0 0 500 500" aria-hidden="true">
      <circle cx="250" cy="250" r="231" opacity=".32" strokeDasharray="1 6"/>
      <g id="wave"></g>
      <circle cx="250" cy="250" r="125" opacity=".25"/>
      <circle id="progress" cx="250" cy="250" r="125" transform="rotate(-90 250 250)" pathLength="60" strokeDasharray="60" strokeWidth="2"/>
    </svg>
    <div className="clock"><span>Speech practice</span><output role="timer" aria-live="off">01:00</output><span id="state" role="status">Ready</span></div>
   </div>
   <div className="controls"><button id="start" className="primary">Start practice</button><button id="reset">Reset ↺</button></div>
   <p>Try a one-minute opening speech. This timer is for practice only.</p>
  </div>
 </section>
 <dl>
  <div><dt>Format</dt><dd>Online</dd></div>
  <div><dt>Date</dt><dd>TBD</dd></div>
  <div><dt>Start time</dt><dd>TBD</dd></div>
  <div><dt>Committees</dt><dd>5</dd></div>
 </dl>
<section id="committees">
 <div><small>01 / Committee lineup</small><h2>Choose your floor.</h2><p>Explore each mandate, meet the board as appointments are announced and check the seat matrix.</p></div>
 <div>{committees.map(c=><a className="line" key={c.code} href={"/committees#"+encodeURIComponent(c.code)}><strong>{c.code}</strong><span>{c.title}</span><span aria-hidden="true" style={{fontFamily:"monospace"}}>↗</span></a>)}</div>
</section>
{phase==='soon'?<Interest/>:<section id="interest"><div><small>02 / Delegate access</small><h2>{phase==='open'?'Register for Prism.':'Your delegate portal.'}</h2><p>Use your own email to activate an account or sign in to check your application.</p></div><a className="cta" href="/portal/index.html?entry=prism">Open delegate portal ↗</a></section>}
<details><summary>What should I practise?</summary>
  <ol>
   <li>Choose a topic you know well and state your position in one sentence.</li>
   <li>Explain who the issue affects and give one example.</li>
   <li>Close with a concrete proposal another delegate could support.</li>
  </ol>
  <a className="cta" href="#start">Go to practice timer ↑</a>
 </details>
</main>
}
function Interest(){
 const [status,setStatus]=useState("")
 async function join(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  const form=event.currentTarget
  setStatus("Sending…")
  try {
   const res=await fetch("/api/waitlist",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(new FormData(form)))})
   const data=await res.json()
   if(!res.ok||!data.ok){setStatus(data.error||"Please try again.");return}
   form.reset()
   setStatus("You’re on the IRIS Prism interest list.")
  }catch{setStatus("We couldn’t confirm your entry. Please try again.")}
 }
 return <section id="interest"><div><small>02 / Delegate registration</small><h2>Join the interest list.</h2><p>Applications will open soon. Leave your details for registration updates. This doesn’t reserve a seat.</p></div>
 <form onSubmit={join}>
 <label>Full name<input required name="name" autoComplete="name" maxLength={90}/></label>
 <label>Email address<input required name="email" type="email" autoComplete="email" maxLength={254}/></label>
 <label>Mobile number (+91)<input required name="phone" type="tel" autoComplete="tel-national" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile number"/></label>
 <button className="primary" disabled={status==="Sending…"}>Join interest list ↗</button>
 <p role="status">{status}</p></form></section>
}
