import {Ambassadors} from "./Ambassadors"
const form="https://docs.google.com/forms/d/e/1FAIpQLSe3woo_rkz4oGQMZNwMd-cqDUU7HC3sfMXdp-doGWfXXskc9w/viewform"
function Apply(){
 return <a className="accent" href={form} target="_blank" rel="noopener noreferrer" aria-label="Apply now via Google Forms (opens in a new tab)">Apply now ↗</a>
}

function CampusFlight(){
 return <div className="ca-art" aria-hidden="true" onPointerMove={event=>{
  const el=event.currentTarget
  const rect=el.getBoundingClientRect()
  el.style.setProperty("--flight-x",((event.clientX-rect.left)/rect.width-.5)*25+"px")
  el.style.setProperty("--flight-y",((event.clientY-rect.top)/rect.height-.5)*18+"px")
 }} onPointerLeave={event=>{
  event.currentTarget.style.removeProperty("--flight-x")
  event.currentTarget.style.removeProperty("--flight-y")
 }}>
 <svg viewBox="0 0 640 426" focusable="false">
  <defs>
   <pattern id="ca-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">
    <path d="M0 0V4" stroke="#833948" strokeWidth="1.4"/>
   </pattern>
   <linearGradient id="ca-wing" x2="0.25" y2="1">
    <stop stopColor="#fff4de"/><stop offset="1" stopColor="#e6a3aa"/>
   </linearGradient>
   <linearGradient id="ca-fold" x2=".85" y2=".8">
    <stop stopColor="#f5c4bb"/><stop offset="1" stopColor="#cc7786"/>
   </linearGradient>
   <g id="ca-point" stroke="#923c50">
    <circle r="10" fill="#f7e7ce"/><circle r="4.5" fill="#b65366"/>
   </g>
   <path id="ca-star" d="M0 -11Q1 -1 10 0Q1 1 0 11Q-1 1 -10 0Q-1 -1 0 -11Z" fill="#873d4a" stroke="none"/>
  </defs>
  <g transform="translate(302 215) rotate(-17)" stroke="#906c51" strokeWidth=".8">
   <circle r="175" strokeDasharray="2 6"/>
   <circle r="156" fill="#ffefd755"/>
   <g opacity=".6">
    {[26,51,75,97,116,132,144,152].map(rx=><ellipse key={rx} rx={rx} ry="156"/>)}
    {Array.from({length:17},(_,j)=>{
     const angle=(j-8)*Math.PI/18
     const y=156*Math.sin(angle),x=156*Math.cos(angle)
     return <path key={j} d={`M${-x} ${y}Q0 ${y+x*.32} ${x} ${y}`}/>
    })}
    <path d="M0 -184V184M-187 0H187" strokeDasharray="5 3"/>
   </g>
   <g strokeWidth="1.1">{Array.from({length:72},(_,j)=>
    <path key={j} d={j%6?'M0 -161v-3':'M0 -161v-9'} transform={`rotate(${j*5})`}/>)}</g>
  </g>
  <path className="ca-route" d="M44 245C28 345 179 390 228 317C263 264 184 261 208 320S383 370 475 305S610 214 596 168" fill="none" stroke="#903e50" strokeDasharray="5 6" strokeWidth="1.6"/>
  <use href="#ca-point" x="44" y="245"/><use href="#ca-point" x="228" y="317"/><use href="#ca-point" x="475" y="305"/><use href="#ca-point" x="596" y="168"/>
  <g fill="#79434a" stroke="none" fontFamily="monospace" fontSize="12" letterSpacing="1.4">
   <text x="32" y="220">CAMPUS</text><text x="608" y="143" textAnchor="end">IRIS PRISM</text>
  </g>
  <use href="#ca-star" x="129" y="87"/><use href="#ca-star" x="528" y="348"/>
  <g className="ca-plane" stroke="#542f31" strokeLinejoin="round" strokeWidth="1.6">
   <path d="M130 185L540 57L376 299L302 244L257 281L244 221Z" fill="#572b3422" stroke="none" transform="translate(4 12)"/>
   <path d="M244 221L540 57L257 281Z" fill="#863d50"/>
   <path d="M257 281L276 225L540 57Z" fill="#d58a94"/>
   <path d="M257 281L276 225L540 57Z" fill="url(#ca-hatch)"/>
   <path d="M130 185L540 57L244 221Z" fill="url(#ca-wing)"/>
   <path d="M276 225L540 57L376 299Z" fill="url(#ca-fold)"/>
   <path d="M148 185L475 80L245 215ZM289 225L519 77L375 289Z" stroke="#fff3df" strokeWidth="1"/>
   <path d="M340 262L391 277L376 299Z" fill="url(#ca-hatch)" stroke="none"/>
   <path d="M88 291L167 249M118 293L196 249M91 270L125 252" stroke="#985263" strokeWidth="1.2"/>
  </g>
 </svg></div>
}

const tiers=[
 ["10+","A discount on your own IRIS Prism registration."],
 ["15+","Free registration and IRIS Summit merchandise."],
 ["20+","A letter of recommendation and a cash reward or voucher."]
]
export function Campus(){
 return <main className="ca">
 <link rel="stylesheet" href="/campus.css" precedence="campus"/>
 <div className="rail">IRIS Prism <span className="ticks"/> Campus Ambassador Programme</div>
 <section className="ca-intro">
  <div><small>01　/　Campus ambassadors</small>
   <h1>Represent IRIS<br/><i>on your campus.</i></h1>
   <p>Bring IRIS Prism to your school or college. Introduce classmates to Model United Nations and help first-time delegates find a committee that fits their interests.</p>
   <div className="actions"><Apply/><a className="outline" href="#perks">Explore perks ↓</a></div>
  </div><CampusFlight/>
 </section>
 <div className="rail">02　/　Your role <span className="rule"/></div>
 <section className="ca-role">
  <div><h2>Start the conversation</h2><p>Share official announcements with student groups and invite classmates to an introduction to IRIS Prism.</p></div>
  <div><h2>Guide your delegation</h2><p>Walk students through the <a href="/committees">five committees</a>, help them sign up and coordinate your campus delegation.</p></div>
  <div><h2>Stay in touch</h2><p>Keep the USG for Campus Ambassador Affairs updated on referrals and pass along questions from your campus.</p></div>
 </section>
 <div className="rail" id="perks">03　/　Proposed perks* <span className="rule"/></div>
 <section className="ca-benefits">
  <div><small>For every ambassador*</small><h2>Recognition for<br/><i>your work.</i></h2>
   <p>Proposed perks include certificates of appointment and completion, plus a social media spotlight on IRIS Summit’s page.</p></div>
  <div><small>Referral milestones*　/　Sign-ups</small>
   <dl>{tiers.map(([n,perk])=><div key={n}><dt>{n}<span> sign-ups</span></dt><dd>{perk}</dd></div>)}</dl>
  </div>
  <div className="ca-award"><h3>Top performer*</h3><p>The “Best Campus Ambassador” trophy and priority consideration for an Organising Committee role at the next edition.</p></div>
  <p className="ca-terms">* All perks, referral thresholds and awards are subject to change. Meeting a milestone does not guarantee a reward.</p>
 </section>
 <Ambassadors/>
 <section className="ca-apply"><div><small>05　/　Applications</small><h2>Become a Campus Ambassador</h2><p>Complete the application on Google Forms.</p></div><Apply/></section>
 </main>
}
