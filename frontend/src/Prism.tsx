import {useEffect} from 'react'
import {startTimer} from './timer.js'
import {committees} from './committees'
export function Prism(){
 useEffect(startTimer,[])
 return <main className="prism">
 <section className="opening">
  <div>
   <small>Event 01　 /　 Registration coming soon</small>
   <h1>IRIS<br/><i>Prism</i></h1>
   <p className="lead">IRIS Prism is the first online Model United Nations (MUN) conference from IRIS Summit. Take a position, negotiate with fellow delegates and draft a resolution together.</p>
   <div className="prismLinks">
    <a className="cta" href="#interest">Registration status <span>↓</span></a>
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
<section id="interest">
 <div><small>02 / Delegate registration</small><h2>Registration opens soon.</h2></div>
 <div><p>We’ll post application dates and instructions here. In the meantime, explore the committees or contact us about bringing a school delegation.</p>
 <a className="cta" href="/contact#write">Contact the Secretariat ↗</a></div>
</section>
<details id="dates"><summary>When is IRIS Prism?</summary>
  <p>The date, start time and registration window have yet to be announced. Check <a href="#interest"><u>registration status</u></a> before making plans.</p>
 </details>
 <details id="seats"><summary>How do I check available seats?</summary>
  <p>Open <a href="/committees"><u>Committees &amp; Councils</u></a>, select a committee and choose “Check live seat matrix”. Each room has 30 seats. Solid marks show filled seats. Individual portfolio assignments stay private.</p>
 </details>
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
</main>
}
