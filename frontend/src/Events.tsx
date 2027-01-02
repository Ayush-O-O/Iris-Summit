import {useState,useEffect,useContext,createContext} from "react"
import catalogue from "../events.json"
import {committees as legacy} from "./committees"
export type Committee={code:string,title:string,room:string,prep:string,agenda?:string,seats:number,filled?:number,board?:Record<string,string>}
export type Entry={
 number:string,sponsored?:boolean,sealed?:boolean,id?:string,name:string,format:string,summary:string,
 page?:string,stage?:string,open?:boolean,start?:string,end?:string,time?:string,fee?:number,
 hero?:string,intro?:string,fields?:string,label?:string,card?:string,registration?:string,heading?:string,
 opens?:string,closes?:string,poster?:string,faq?:string,committees?:Committee[]
}
type ProgrammeData={upcoming?:boolean,events:Entry[],directory?:{title?:string,intro?:string,fields?:string},loaded?:boolean,error?:boolean}
export const partner=catalogue[1] as Entry
export const partnerLabel="Event "+partner.number
export const register="/prism"
export const eventUrl=(e:Entry)=>e.number==="01"?"/prism":"/event-"+e.number
export const committeeUrl=(e:Entry)=>"/committees?event="+e.number
export const title=(e:Entry)=>e.label||(e.sealed?"Event "+e.number:e.name)
export const stage=(e:Entry)=>e.sealed?"Under seal":e.open?"Registrations open":e.stage==="Registrations open"?"Registration closed":e.stage||"Registration status"
const initial:ProgrammeData={events:[{...catalogue[0] as Entry,id:'prism',committees:legacy.map(c=>({...c,seats:30}))},partner]}
export const ProgrammeContext=createContext(initial)
export function useProgramme(){
 const [data,set]=useState(initial)
 useEffect(()=>{
  const controller=new AbortController()
  let busy=false,last=''
  async function refresh(){
   if(busy||document.hidden)return
   busy=true
   try{
    const response=await fetch('/api/programme',{cache:'no-store',signal:controller.signal})
    if(!response.ok)throw Error()
    const raw=await response.text()
    if(raw===last)return
    const next:ProgrammeData=JSON.parse(raw)
    if(!Array.isArray(next.events))throw Error()
    if(next.upcoming)next.events.push({...partner})
    for(const e of next.events){
     e.sponsored=e.number==='02'
     e.format=e.format||'TBD'
     for(const c of e.committees||[]){
      const prior=e.id==='prism'?legacy.find(x=>x.code.toLowerCase()===c.code.toLowerCase()|| (x.code==='MARVEL' && /^marvel/i.test(c.code))):undefined
      c.title=c.title||prior?.title||c.code
      c.room=c.room||prior?.room||''
      c.prep=c.prep||prior?.prep||''
     }
    }
    last=raw
    set({...next,loaded:true})
   }catch{
    if(!controller.signal.aborted){last='';set(prev=>({...prev,error:true}))}
   }finally{busy=false}
  }
  refresh()
  const timer=setInterval(refresh,30000)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[])
 return data
}
export function Details({fields}:{fields?:string}){
 const rows:[string,string][]=JSON.parse(fields||'[]')
 return rows.length?<dl className="extraDetails">{rows.map(([key,value],i)=><div key={i}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>:null
}
export function Programme(){
 const {events}=useContext(ProgrammeContext)
 return <section className="programme" aria-label="IRIS events">
 {events.map(e=><a key={e.number} href={eventUrl(e)}>
 <small>Event {e.number}</small><span>{title(e)}</span>
 <small>{stage(e)}　↗</small>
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
 const {events,directory}=useContext(ProgrammeContext)
 const event=events[index]||events[0]
 if(!event)return <main className="series"><section className="seriesIntro"><h1>{directory?.title||'Our events'}</h1><p>{directory?.intro||'No events to display yet.'}</p><Details fields={directory?.fields}/></section></main>
 return <main className="series">
 <div className="rail">IRIS Summit<span className="ticks"/>Event programme</div>
 <section className="seriesIntro showcase">
  <div><small>Edition {event.number}　/　{stage(event)}</small>
   <h1>{directory?.title||<>Our <i>events.</i></>}</h1>
   {directory?.intro&&<p>{directory.intro}</p>}<Details fields={directory?.fields}/>
   <div aria-live="polite"><h2>{title(event)}</h2>
   <p>{event.card||(event.summary||'').slice(0,220)+(event.summary?.length>220?'…':'') || (event.sealed?'This invitation is sealed. More details will follow.':stage(event))}</p></div>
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
 <h1>{entry.hero||<>We’re keeping<br/>this one <i>sealed.</i></>}</h1>
 <p>{entry.summary||'When we break the seal, you’ll get the name. Watch this space.'}</p>
 <Details fields={entry.fields}/>
 {entry.sponsored&&<div className="actions"><a className="accent" href="/sponsorship">Partner with Event {entry.number} ↗</a></div>}
 </div>{entry.sealed&&<Seal number={entry.number}/>}</section>
 <Programme/></main>
}
