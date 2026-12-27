import {useState} from "react"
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
 <text fontFamily="Georgia" fill="#6d3034" fontSize="14" letterSpacing="4"><textPath href="#sealText" startOffset="50%" textAnchor="middle">IRIS SUMMIT</textPath></text>
 <circle cx="250" cy="210" r="99" fill="url(#inkRed)" stroke="#7b3342" strokeWidth="4"/>
 <g stroke="#f2caab" fill="none"><circle cx="250" cy="210" r="90"/><circle cx="250" cy="210" r="84" strokeDasharray="1 3"/></g>
 <text x="250" y="239" fontFamily="Georgia" textAnchor="middle" fontSize="92" fill="#f7e7ce">{number}</text>
 <text x="250" y="338" textAnchor="middle" fill="#773545" fontSize="14" letterSpacing="5">✦　SEALED　✦</text>
 </svg>
}
function Invitation({event}:{event:Entry}){
 const lines=Array.from({length:36},(_,i)=>i)
 return <svg className="seriesPass" viewBox="0 0 570 386" aria-hidden="true" stroke="none">
  <defs>
   <linearGradient id="passPaper" x2="1" y2="1">
    <stop stopColor="#fff7e5"/><stop offset="1" stopColor="#ecc7b5"/>
   </linearGradient>
   <linearGradient id="passGlass" x2=".8" y2="1">
    <stop stopColor="#ffecbf"/><stop offset=".48" stopColor="#f6a3aa"/><stop offset="1" stopColor="#762a47"/>
   </linearGradient>
   <pattern id="passLines" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0V5" stroke="#91424a" strokeWidth="1.1"/></pattern>
  </defs>
  <g fill="none" stroke="#8a4e47" strokeWidth=".6">
   <ellipse cx="284" cy="194" rx="279" ry="117" transform="rotate(-20 284 194)" strokeDasharray="3 5"/>
   <path d="M8 42H40M24 26V58M529 345H561M545 329V361"/>
  </g>
  <g transform="rotate(9 285 193)">
   <rect x="75" y="58" width="435" height="265" fill="#d59298" stroke="#8e4652"/>
   <rect x="84" y="67" width="417" height="247" fill="url(#passLines)" stroke="#8e4652"/>
  </g>
  <g transform="rotate(-7 285 193)">
   <path fill={event.sealed?"url(#passPaper)":"#231f26"} stroke="#603339" d="M50 58H520V181a12 12 0 0 0 0 24V328H50V205a12 12 0 0 0 0-24Z"/>
   <g fill="none" stroke={event.sealed?"#813349":"#e7bfa2"} strokeWidth=".85">
    <rect x="62" y="70" width="446" height="246"/><path d="M435 58V328" strokeDasharray="4 5"/>
    <path d="M79 107H417M79 279H417"/>
   </g>
   <g fill={event.sealed?"#813349":"#fce6cb"} fontFamily="monospace" fontSize="12" letterSpacing="2">
    <text x="81" y="94">IRIS SUMMIT</text><text x="415" y="94" textAnchor="end">EVENT / {event.number}</text>
    <text x="81" y="302">{event.sealed?"UNDER SEAL":event.format.toUpperCase()}</text>
    <text x="415" y="302" textAnchor="end">✦　✦　✦</text>
    <text transform="translate(480 193) rotate(-90)" textAnchor="middle" fontFamily="Georgia" fontSize="20" letterSpacing="6">IRIS SUMMIT</text>
   </g>
   {event.sealed?<g transform="translate(146 110) scale(.4)"><Seal number={event.number}/></g>:<>
    <g strokeWidth=".65" fill="none">
     {lines.map(i=><path key={i} d={'M80 '+(182+i*.56)+'L211 193L283 '+(189+i*.26)+'L417 '+(122+i*4.05)} stroke={i<11?"#f7db9f":i<24?"#ee98a3":"#bb8cb6"}/>)}
     <circle cx="247" cy="193" r="79" stroke="#f2b8a0" strokeDasharray="1 4"/>
     <path d="M247 124L169 256H325Z" stroke="#fae4c8" fill="url(#passGlass)" fillOpacity=".78" strokeWidth="1.6"/>
     {lines.map(i=><path key={i} d={'M247 124L'+(169+i*4.45)+' 256'} stroke="#fff2d8" opacity=".56"/>)}
     <path d="M247 124L263 222L325 256M263 222L169 256" stroke="#fff5d3" strokeWidth="1.4"/>
    </g>
   </>}
  </g>
 </svg>
}
function EventIndex(){
 const [index,pick]=useState(0)
 const event=events[index]
 return <main className="series">
 <div className="rail">IRIS Summit<span className="ticks"/>Event programme</div>
 <section className="seriesIntro showcase">
  <div><small>Edition {event.number}　/　{event.sealed?"Under seal":event.format}</small>
   <h1>Our <i>events.</i></h1>
   <div aria-live="polite"><h2>{event.sealed?"Event "+event.number:title(event)}</h2>
   <p>{event.sealed?"This invitation is sealed. Only the number is public for now.":event.summary}</p></div>
   <a className="accent" href={eventUrl(event)}>{event.sealed?"Preview the invitation":"Explore "+event.name} ↗</a>
  </div>
  <div className="passStack"><a href={eventUrl(event)} aria-label={"Open "+title(event)}><Invitation event={event} key={event.number}/></a>
   <div className="passControl">
    <button aria-label="Previous event" onClick={()=>pick((index+events.length-1)%events.length)}>←</button>
    <small>{event.number}　/　{String(events.length).padStart(2,"0")}</small>
    <button aria-label="Next event" onClick={()=>pick((index+1)%events.length)}>→</button>
   </div>
  </div>
 </section>
 <Programme/></main>
}
export function EventPage({entry}:{entry?:Entry}){
 if(!entry)return <EventIndex/>
 return <main className="series">
 <div className="rail"><a href="/events">← All events</a><span className="ticks"/>Event {entry.number}</div>
 <section className="seriesIntro feature"><div><small>IRIS Summit　/　Event {entry.number}</small>
 {entry.sealed?<><h1>We’re keeping<br/>this one <i>sealed.</i></h1>
 <p>For now, you get a number. When we break the seal, you’ll get the name. Watch this space.</p></>:<><h1>{entry.name}</h1><small>{entry.format}</small><p>{entry.summary}</p>
 {entry.action&&entry.link&&<a className="accent" href={entry.link}>{entry.action} ↗</a>}</>}
 {entry.sponsored&&<div className="actions"><a className="accent" href="/sponsorship">Partner with Event {entry.number} ↗</a></div>}
 </div>{entry.sealed&&<Seal number={entry.number}/>}</section>
 <Programme/></main>
}
