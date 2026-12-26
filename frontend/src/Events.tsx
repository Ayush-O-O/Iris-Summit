import catalogue from "../events.json"
type Base={number:string,sponsored?:boolean}
type Entry=Base&({sealed:true}|{sealed?:false,name:string,format:string,summary:string,page?:string,action?:string,link?:string,featured?:boolean})
export const events=catalogue as Entry[]
export const partner=events.find(e=>e.sponsored)!
export const partnerLabel="Event "+partner.number
export const featured=events.find(e=>!e.sealed&&e.featured)
export const register=featured&&!featured.sealed?(featured.page||featured.link||"/events"):"/events"
export const eventUrl=(e:Entry)=>!e.sealed&&e.page?e.page:"/event-"+e.number
export const title=(e:Entry)=>e.sealed?"Event "+e.number:e.name
export function Programme(){
 return <section className="programme" aria-label="IRIS events">
 {events.map(e=><a key={e.number} href={eventUrl(e)}>
 <small>Event {e.number}</small><span>{e.sealed?<i>Under seal</i>:e.name}</span>
 <small>{e.sealed?"Preview":e.format}　↗</small>
 </a>)}
 </section>
}
function Seal({number}:{number:string}){
 return <svg viewBox="0 0 500 420" aria-hidden="true" className="eventSeal">
 <defs><radialGradient id="inkRed" cx=".32" cy=".25"><stop stopColor="#c6777e"/><stop offset="1" stopColor="#712335"/></radialGradient>
 <path id="sealText" d="M130 210a120 120 0 1 1 240 0"/></defs>
 <g fill="none" stroke="#904254" strokeWidth=".7">
 <path d="M0 210H500M250 0V420" strokeDasharray="2 5"/>
 <circle cx="250" cy="210" r="185" strokeDasharray="1 5"/>
 {Array.from({length:72},(_,i)=><ellipse key={i} cx="250" cy="210" rx="172" ry="141" transform={'rotate('+i*2.5+' 250 210)'}/>)}
 <circle cx="250" cy="210" r="144"/><circle cx="250" cy="210" r="106"/>
 </g>
 <text fontFamily="Georgia" fill="#6d3034" fontSize="14" letterSpacing="4"><textPath href="#sealText" startOffset="50%" textAnchor="middle">IRIS MODEL UNITED NATIONS</textPath></text>
 <circle cx="250" cy="210" r="99" fill="url(#inkRed)" stroke="#7b3342" strokeWidth="4"/>
 <g stroke="#f2caab" fill="none"><circle cx="250" cy="210" r="90"/><circle cx="250" cy="210" r="84" strokeDasharray="1 3"/></g>
 <text x="250" y="239" fontFamily="Georgia" textAnchor="middle" fontSize="92" fill="#f7e7ce">{number}</text>
 <text x="250" y="338" textAnchor="middle" fill="#773545" fontSize="14" letterSpacing="5">✦　SEALED　✦</text>
 </svg>
}
export function EventPage({entry}:{entry?:Entry}){
 if(!entry)return <main className="series"><div className="seriesIntro"><small>IRIS Model United Nations</small><h1>Our <i>events.</i></h1><p>Each IRIS event has its own format, programme and way to take part. Choose an edition to explore it.</p></div><Programme/></main>
 return <main className="series">
 <div className="rail"><a href="/events">← All events</a><span className="ticks"/>Event {entry.number}</div>
 <section className="seriesIntro feature"><div><small>IRIS MUN　/　Event {entry.number}</small>
 {entry.sealed?<><h1>We’re keeping<br/>this one <i>sealed.</i></h1>
 <p>For now, you get a number. When we break the seal, you’ll get the name. Watch this space.</p></>:<><h1>{entry.name}</h1><small>{entry.format}</small><p>{entry.summary}</p>
 {entry.action&&entry.link&&<a className="accent" href={entry.link}>{entry.action} ↗</a>}</>}
 {entry.sponsored&&<div className="actions"><a className="accent" href="/sponsorship">Partner with Event {entry.number} ↗</a></div>}
 </div>{entry.sealed&&<Seal number={entry.number}/>}</section>
 <Programme/></main>
}
