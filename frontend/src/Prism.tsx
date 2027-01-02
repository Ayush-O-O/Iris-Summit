import {useEffect,useContext} from 'react'
import {startTimer} from './timer.js'
import {stage,Details,committeeUrl,ProgrammeContext,type Entry} from './Events'
const date=(s?:string)=>s?new Date(s+'T00:00:00Z').toLocaleDateString('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'TBD'
export function Prism({event:e}:{event:Entry}){
 useEffect(startTimer,[])
 const {error}=useContext(ProgrammeContext)
 const committees=e.committees||[]
 const open=e.open&&!error
 const link='/portal?event='+encodeURIComponent(e.id||'')
 const faq:[string,string][]=JSON.parse(e.faq||'[]')
 const dates=date(e.start)+(e.end&&e.end!==e.start?' – '+date(e.end):'')
 const hero=e.hero||e.name
 const [first,...rest]=hero.trim().split(/ +/)
 return <main className="prism">
 <section className="opening">
  <div>
   <small>Event {e.number}　 /　 {error?'Check portal':stage(e)}</small>
   <h1 className={hero.length>15?'longTitle':''}>{first}{rest.length>0&&<><br/><i>{rest.join(' ')}</i></>}</h1>
   <p className="lead">{e.intro||e.summary}</p>
   <div className="prismLinks">
    <a className="cta" href={open?link:"#interest"}>{open?'Register now ↗':'Registration status ↓'}</a>
    <a href="#committees">Committees ↓</a>
    {e.id==='prism'&&<a href="/assets/dossier.txt" download>Delegate dossier ↓</a>}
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
 {e.poster&&<img src={e.poster} alt={e.name+' poster'} style={{maxWidth:'100%',maxHeight:'70vh'}}/>}
 <dl>
  <div><dt>Venue / Format</dt><dd>{e.format}</dd></div>
  <div><dt>Date</dt><dd>{dates}</dd></div>
  <div><dt>Start time</dt><dd>{e.time||'TBD'}</dd></div>
  <div><dt>Committees</dt><dd>{committees.length||'TBA'}</dd></div>
 </dl>
 <Details fields={e.fields}/>
 <section id="committees">
 <div><small>01 / Committee lineup</small><h2>{e.heading||'Choose your floor.'}</h2>
 <p>{committees.length?'Explore the agendas, meet the board and check the seat matrix.':'Committees will appear here once announced.'}</p></div>
 <div>{committees.map(c=><a className="line" key={c.code} href={committeeUrl(e)+'#'+encodeURIComponent(c.code)}><strong>{c.code}</strong><span>{c.title===c.code?c.agenda:c.title}</span><span>↗</span></a>)}</div>
 </section>
 <section id="interest">
 <div><small>02 / Delegate registration</small><h2>{error?'Check the portal':stage(e)}</h2></div>
 <div>
 {e.fee!=null&&<p>{e.fee?'Registration fee · ₹'+e.fee/100+' (non-refundable)':'Free registration'}</p>}
 {(e.opens||e.closes)&&<p>{date(e.opens)} – {date(e.closes)} · IST</p>}
 {e.registration&&<p>{e.registration}</p>}
 {open?<a className="cta" href={link}>Register for {e.name} ↗</a>:<a className="cta" href="/contact#write">Contact the Secretariat ↗</a>}
 </div></section>
 {faq.length?faq.map(([question,answer],i)=><details key={i}><summary>{question}</summary><p>{answer}</p></details>):<>
 <details id="dates"><summary>When is {e.name}?</summary><p>{dates} · {e.time||'Start time to be announced'}</p></details>
 <details id="seats"><summary>How do I check available seats?</summary>
 <p>Open <a href={committeeUrl(e)}><u>Committees &amp; Councils</u></a>, select a committee and choose “Check live seat matrix”. Solid marks show filled seats.</p></details>
 <details id="delegations"><summary>Can I bring a school delegation?</summary>
  <p><a href="/contact#write"><u>Contact the Secretariat</u></a> with your school name, estimated group size and committee preferences to ask about group registration.</p>
 </details>
 <details><summary>What should I practise?</summary>
  <ol>
   <li>Choose a topic you know well and state your position in one sentence.</li>
   <li>Explain who the issue affects and give one example.</li>
   <li>Close with a concrete proposal another delegate could support.</li>
  </ol>
  <a className="cta" href="#start">Go to practice timer ↑</a>
 </details>
</>}</main>
}
