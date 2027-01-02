import {useEffect,useRef,useState} from 'react'
import {eventUrl,type Entry,type Committee} from './Events'

const point=(r:number,a:number)=>[r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)]
function band(r:number,R:number,a:number,b:number){
 const large=Number(b-a>180)
 return 'M'+point(r,a)+'A'+[r,r,0,large,1,...point(r,b)]+'L'+point(R,b)+'A'+[R,R,0,large,0,...point(R,a)]+'Z'
}

function Sector({i,active,select,committees,step}:{committees:Committee[],step:number,i:number,active:boolean,select:()=>void}){
 const gap=Math.min(2,step/8),a=153+step*i+gap,b=a+step-2*gap
 return <g role="button" aria-label={committees[i].code} aria-pressed={active} tabIndex={0} className="sector"
 onClick={select} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select()}}}>
 <path className="zone" d={band(104,317,a,b)}/>
 {[122,162,202,242].map(r=>{
  const n=Math.round((b-a)*r/1080)
  return <g key={r} stroke="#30291f" fill="#faecd5">
   {Array.from({length:n},(_,j)=>{
    const left=a+(b-a)*j/n,right=a+(b-a)*(j+1)/n
    const [x,y]=point(r+19,(left+right)/2)
    return <g key={j}><path d={band(r,r+9,left,right)}/><circle cx={x} cy={y} r="4"/></g>
   })}
  </g>
 })}
 {Array.from({length:11},(_,j)=>{
  const angle=a+(b-a)*(j+.5)/11,[x,y]=point(297,angle),[tx,ty]=point(281,angle)
  return <g key={j}><circle r="4" cx={x} cy={y} stroke="#30291f" fill="#faecd5"/><text x={tx} y={ty+3} fontSize="8" fill="#806744">{i*11+j+1}</text></g>
 })}
 </g>
}
function current(committees:Committee[]){
 return Math.max(0,committees.findIndex(c=>location.hash==="#"+encodeURIComponent(c.code)))
}
export function Chamber({event,events}:{event?:Entry,events:Entry[]}){
 const committees=event?.committees||[]
 const step=234/Math.max(1,committees.length)
 const picker=<div className="rail">
  <a href="/verify">Verify Credential ↗</a>
  {event&&<a href={eventUrl(event)}>{event.name} ↗</a>}
  <span className="ticks"/>
  <label>Committees &amp; Councils {events.length>1&&<select aria-label="Choose event" value={event?.number||''} onChange={e=>location.href='/committees?event='+e.target.value}>
   {!event&&<option value="">Select an event</option>}
   {events.map(x=><option key={x.number} value={x.number}>{x.name}</option>)}
  </select>}</label></div>
 const [index,setIndex]=useState(0)
 const [matrix,setMatrix]=useState(false)
 useEffect(()=>{
  const change=()=>setIndex(current(committees))
  change()
  window.addEventListener("hashchange",change)
  return ()=>window.removeEventListener("hashchange",change)
 },[event])
 function choose(i:number){location.hash=encodeURIComponent(committees[i].code);setIndex(i)}
 if(!event||!committees.length)return <main className="chamber">{picker}<section className="seriesIntro"><h1>{event?'Committees to be announced':'Choose an event'}</h1><a href="/events">All events ↗</a></section></main>
 const c=committees[index]||committees[0],angle=153+(index+.5)*step
 return <main className="chamber">
 {picker}
 <div className="choices" aria-label="Select a committee" role="group">{committees.map((item,i)=>
 <button key={item.code} aria-pressed={index===i} onClick={()=>choose(i)}><small>0{i+1}</small>{item.code}</button>)}</div>
 <section className="floor">
<svg viewBox="0 0 820 595" aria-label="Parliamentary floor plan. Select a seating area to change the briefing." role="group">
   <g transform="translate(410 384)" textAnchor="middle">
    <g stroke="#806744" strokeWidth=".65" opacity=".6" fill="none">
      <path d="M-410 0H410 M0 -384V211 M-384 -384L211 211 M384 -384L-211 211"/>
      <circle r="345" strokeDasharray="4 4"/><circle r="102"/><circle r="93" strokeDasharray="4 3"/>
      <circle r="535" strokeDasharray="4 3"/>
    </g>
    <g fontFamily="monospace" fontSize="12" fill="#776344">
      <text y="-356">90°</text><text x="-254" y="-256">135°</text><text x="254" y="-256">45°</text>
      <text x="-365" y="4">180°</text><text x="365" y="4">0°</text>
    </g>
    <path d={band(317,322,153,387)} fill="#f8ecd5" stroke="#382b21"/>
    {committees.map((item,i)=><Sector step={step} committees={committees} key={item.code} i={i} active={i===index} select={()=>choose(i)}/>)}
    <g id="pointer" pointerEvents="none" aria-hidden="true">
     <path id="leader" d={"M"+point(56,angle)+"L"+point(211,angle)} stroke="#a64659" strokeWidth="1.6" fill="none"/>
     <g id="spot" transform={"translate("+point(211,angle)+")"}><circle r="16" fill="#d58a9477"/><circle r="9" fill="#ac4356" stroke="#fff4e1" strokeWidth="2"/></g>
    </g>
    <g fill="#f7ead3" stroke="#382b21">
     <path d="M-56 117H56V163H-56Z M-49 115H49V156H-49Z"/>
     <path d="M-42 93L-90 110L-83 131L-42 119Z M42 93L90 110L83 131L42 119Z"/>
     <path d="M-42 109L-85 124M42 109L85 124"/>
     <path d="M-42 93H42V149H-42Z M-42 113H42"/>
    </g>
    <circle r="54" fill="#f7ead3"/>
    <text y="-23" fontFamily="monospace" fontSize="12">IRIS Summit //</text>
    <text id="centre" y="6" fontFamily="Georgia" fontSize="19">{c.code.length>14?c.code.slice(0,12)+"…":c.code}</text>
    <text y="28" fontSize="11" fontFamily="monospace">ASSEMBLY FLOOR</text>
   </g>
  </svg> <article aria-live="polite">
 <small>Committee briefing　 /　 0{index+1}</small>
 <h1>{c.title}</h1>
 <p>{c.room}</p>
 <dl><div><dt>Agenda</dt><dd>{c.agenda||"To be announced"}</dd></div><div><dt>Chair</dt><dd>{c.board?.Chair||'TBD'}</dd></div><div><dt>Co-Chair</dt><dd>{c.board?.['Co-Chair']||'TBD'}</dd></div></dl>
 <button className="accent" onClick={()=>setMatrix(true)}>Check live seat matrix ↗</button>
 </article></section>
 {c.prep&&<section className="prep"><div><small>Before the session</small><h2>Prepare for {c.code}</h2></div><p>{c.prep}</p></section>}
 <div className="rail"><a href={eventUrl(event)+"#interest"}>Check registration status ↗</a><span className="ticks"/><a href="/contact#write">Ask IRIS ↗</a></div>
 {matrix&&<Matrix key={c.code} committee={c} name={event.name} close={()=>setMatrix(false)}/>}
 </main>
}
function Matrix({committee,name,close}:{committee:Committee,name:string,close:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const {code,seats,filled}=committee
 useEffect(()=>{ref.current?.showModal()},[])
 return <dialog ref={ref} onClose={close} aria-labelledby="matrixTitle">
 <button id="close" aria-label="Close" onClick={()=>ref.current?.close()}>×</button>
 <small>{name} / {code}</small><h2 id="matrixTitle">Seat matrix</h2>
 <p aria-live="polite">{filled===undefined?"Checking seat count…":filled===null?"Seat count unavailable":filled+" of "+seats+" seats filled"}</p>
 <div className={filled==null?"seats unknown":"seats"} aria-hidden="true">{Array.from({length:seats},(_,i)=>
 <svg key={i} viewBox="0 0 44 40" className={filled!=null&&i<filled?"solid":""}><rect x="2" y="2" width="40" height="15" rx="2"/><path d="M2 12H42"/><circle cx="22" cy="28" r="7.5"/></svg>)}</div>
 <p>Solid marks show filled seats. Portfolio assignments are private.</p></dialog>
}
