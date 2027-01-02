import {Verify} from "./Verify"
import {Contact,DelegatePortal,Footer} from "./Contact"
import {ProgrammeContext,useProgramme,stage,committeeUrl, eventUrl, register, title, Programme, EventPage, partnerLabel} from "./Events"
import {Support} from "./Support"
import tiers from "./tiers.json"
import {About} from "./About"
import {Campus} from "./Campus"
import {useEffect,useRef,useState} from 'react'
import {createRoot,hydrateRoot} from 'react-dom/client'
import {mountEngraving} from './engrave'
import {Directory} from './Directory'

import './ink.js'
import {startHome} from './homeEffects.js'
import {Prism} from './Prism'
import {Chamber} from './Chamber'
if(typeof document!=="undefined")document.body.classList.toggle("team-page",/^\/teams(\.html)?\/?$/.test(location.pathname))
const notices = {
  "Before the summit": "Read your mandate. Find two reliable sources for your assigned position, write a one-minute opening statement and identify one compromise you could accept.",
  "On the floor": "Raise your placard to request the floor. Once recognised, address the chair, state your position and propose a specific change. Follow the chair’s instructions for motions and voting.",
  "School delegations": "Choose a faculty adviser, collect expressions of interest and note each student’s preferred role. Wait for eligibility and group registration details before making travel arrangements.",
};
export function App({path}:{path:string}){
  const dialog=useRef<HTMLDialogElement>(null)
  const [topic,setTopic]=useState<keyof typeof notices>("Before the summit")
  const [expanded,setExpanded]=useState(false)
  function closeMenus(event?:MouseEvent){
    const target=event?.target
    if(!(target instanceof Element && target.closest("header nav, .navSwitch")))setExpanded(false)
    document.querySelectorAll<HTMLDetailsElement>("header details").forEach(menu=>{
      if(!menu.contains(event?.target as Node|null))menu.open=false
    })
  }
  function show(key:keyof typeof notices){closeMenus();setTopic(key);dialog.current?.showModal()}
  useEffect(()=>{
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=="Escape")return
      const open=document.querySelector<HTMLElement>("header .profile[open] summary, header nav details[open] summary")
      const toggle=document.querySelector<HTMLElement>(".navSwitch[aria-expanded=true]")
      closeMenus()
      ;(toggle||open)?.focus()
    }
    const media=matchMedia("(max-width: 1080px)")
    const reset=()=>closeMenus()
    media.addEventListener("change",reset)
    document.addEventListener("click",closeMenus)
    document.addEventListener("keydown",escape)
    return ()=>{media.removeEventListener("change",reset);document.removeEventListener("click",closeMenus);document.removeEventListener("keydown",escape)}
  },[])
  const route=path.replace(/(\.html|\/)$/,"")
  const data=useProgramme()
  const {events}=data
  const entry=events.find(e=>eventUrl(e)===route)
  useEffect(()=>{
    if(!document.querySelector('link[rel="canonical"]'))document.title=route===""||route==="/index"?"IRIS Summit":(route==="/verify"?"Verify Credential":route==="/contact"?"Contact":route==="/delegate-portal"?"Delegate Portal":entry?title(entry):route==="/events"?"Events":route==="/fundraiser"?"Fundraiser":route==="/sponsorship"?"Sponsorship":route==="/about"?"Our Story":route==="/campus-ambassador"?"Campus Ambassadors":route==="/teams"?"Secretariat & Teams":route==="/committees"?"Committees & Councils":"IRIS Prism")+" • IRIS Summit"
    const id=location.hash.slice(1)
    if(id)document.getElementById(id)?.scrollIntoView()
  },[])
  const editions=events.filter(e=>!e.sealed)
  const selected=!data.loaded||typeof window==='undefined'?'':new URLSearchParams(location.search).get('event')
  const current=entry&&!entry.sealed?entry:selected?editions.find(e=>e.number===selected):editions.find(e=>e.open)||editions[0]
  const feature=editions.find(e=>e.open)||editions[0]
  const eventRoute=/^\/event-\d+$/.test(route)||route==='/prism'
  useEffect(()=>{
   if(entry)document.title=title(entry)+' • IRIS Summit'
   if(data.loaded&&location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()
  },[entry?.name,entry?.label,data.loaded])
  return <ProgrammeContext.Provider value={data}><header>
  <a className="brand" href="/"><img src="/assets/logo.webp" alt="IRIS Summit emblem" aria-hidden="true"/><span>IRIS Summit<small>Model United Nations</small></span></a>
  <button type="button" className="navSwitch" aria-label={expanded?"Close menu":"Open menu"} aria-expanded={expanded} aria-controls="mainNav" onClick={()=>setExpanded(v=>!v)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={expanded?"M5 5L19 19M19 5L5 19":"M2 5H22M2 12H22M2 19H22"}/></svg>
  </button>
  <nav id="mainNav" aria-label="Main" data-expanded={expanded}>
    <details>
      <summary>Summit &amp; Portal</summary>
      <div className="drop" style={{maxHeight:"75vh",overflowY:"auto"}}>
        <a href="/events">All events <em>Explore ↗</em></a>
        {events.map(e=><a key={e.number} href={eventUrl(e)}>{e.number} / {title(e)}<em>{stage(e)} ↗</em></a>)}
        <a href={current?committeeUrl(current):"/committees"}>Committees &amp; Councils</a>
        <a href="/delegate-portal">Delegate Portal</a>
        <a href="/verify">Verify Credential</a>
        <a href="/campus-ambassador">Campus Ambassadors</a>
      </div>
    </details>
    <a href="/fundraiser">Fundraiser</a>
    <a href="/sponsorship">Sponsorship</a>
    <details>
      <summary>Community</summary>
      <div className="drop">
        <a href="/about">About IRIS Summit</a>
        <a href="/teams">Secretariat &amp; Teams</a>
        <a href="/contact">Contact Us</a>
      </div>
    </details>
  </nav>
  <a className="badge" href="/events">All events ↗</a>
  <a className="accent" href={feature?eventUrl(feature):"/events"}>{feature?title(feature):"Events"} ↗</a>
<details className="profile"><summary aria-label="Profile"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></summary>
    <div className="drop"><a href="/portal">Member sign in ↗</a><a href="/delegate-portal">Delegate Portal</a><a href={current?eventUrl(current)+"#interest":"/events"}>Registration status</a></div>
  </details>
</header>
{data.error&&<p role="alert">Live event information is unavailable. Check the portal before registering.</p>}
{route==="/verify"?<Verify/>:route==="/contact"?<Contact/>:route==="/delegate-portal"?<DelegatePortal/>:route==="/events"?<EventPage/>:eventRoute?entry?(entry.sealed?<EventPage entry={entry}/>:<Prism key={entry.number} event={entry}/>):<main className="seriesIntro"><h1>{data.loaded?'Event unavailable':data.error?'Programme unavailable':'Loading event…'}</h1><a href="/events">All events ↗</a></main>:route==="/sponsorship"||route==="/fundraiser"?<Support sponsor={route==="/sponsorship"}/>:route==="/about"?<About/>:route==="/campus-ambassador"?<Campus/>:route==="/teams"?<Teams/>:route==="/committees"?<Chamber key={current?.number} event={current} events={editions}/>:<Home show={show}/>}
<Footer/>
<dialog ref={dialog} aria-labelledby="topic"><button id="close" aria-label="Close" onClick={()=>dialog.current?.close()}>×</button>
<h2 id="topic">{topic}</h2><p>{notices[topic]}</p>
</dialog>
</ProgrammeContext.Provider>
}
function Home({show}:{show:(key:keyof typeof notices)=>void}){
 useEffect(startHome,[])
 return <><div className="rail"><span className="ticks"></span>01 / IRIS briefing</div>
<main>
  <div className="hero">
    <section className="intro">
      <small>IRIS Summit · Student-led</small>
      <h1>Bridging Diplomacy.<br/>Shaping Constitutional<br/>Prestige.</h1>
      <h2>Model United Nations for school and college students</h2>
      <p>IRIS Summit is a student-led MUN series. Our first conference, IRIS Prism, takes place online. Explore the <a href="/committees"><u>committee lineup</u></a> and check <a href="/prism#interest"><u>registration status</u></a>.</p>
      <div className="actions">
        <a className="accent" href={register}>IRIS Prism ↗</a>
        <a className="outline" href="/events">Explore events ↗</a>
      </div>
      <small className="stats"><a href="/prism">Event 01　/　IRIS Prism · Online ↗</a></small>
    </section>
    <figure>
      <svg viewBox="0 0 640 440" role="img" aria-label="Architectural drawing of parliamentary benches within orbital rings">
        <defs>
          <g id="cross"><path d="M-13 0H13 M0 -13V13"/></g>
          <g id="bench"></g>
        </defs>
        <g transform="translate(320 220)">
          <g stroke="#b16a6d" opacity=".7">
            <use href="#cross" x="-225" y="-100"/><use href="#cross" x="188" y="159"/>
            <use href="#cross" x="-144" y="-172"/><use href="#cross" x="211" y="-95"/>
            <path d="M-286 0H286 M0 -206V206 M-170 -147L170 147 M-170 147L170 -147" opacity=".6"/>
            <circle r="180" strokeDasharray="104 65 230 180"/>
            <circle r="190" strokeDasharray="60 395 90 310"/>
            <circle r="4" cy="-180" fill="#f7ead4"/><circle r="4" cy="180" fill="#f7ead4"/>
          </g>
          <g strokeDasharray="3 4" opacity=".6">
            <ellipse rx="246" ry="104" transform="rotate(15)"/>
            <ellipse rx="246" ry="104" transform="rotate(-15)"/>
            <ellipse rx="100" ry="150"/><circle r="54"/>
          </g>
          <g id="seating"></g>
          <circle r="150"/><ellipse rx="54" ry="150"/><ellipse rx="242" ry="103"/>
          <circle r="8" fill="#d58a94" stroke="none"/>
          <g fill="#26231e"><circle cx="-242" r="4"/><circle cx="242" r="4"/><circle cy="150" r="3"/></g>
          <g fill="#d58a94" stroke="none"><circle cx="180" r="4"/><circle cx="-180" r="4"/></g>
          <circle id="marker" r="5" fill="#27231e"/>
          <path d="M0 -150L92 -150L132 -184H154 M-83 65L-160 153H-179"/>
        </g>
        <g className="tag">
          <rect x="474" y="18" width="142" height="42"/>
          <rect x="16" y="355" width="198" height="43"/>
          <text x="484" y="35">SESSION / 01</text><text x="484" y="50">IRIS PRISM</text>
          <text x="26" y="372">STATUS / PRE-LAUNCH</text><text x="26" y="387">DOCKET IN PREPARATION</text>
        </g>
      </svg>
      <button id="motion" aria-label="Pause diagram animation">Ⅱ</button>
    </figure>
  </div>
  <div className="rail">02 / Event programme <span className="rule"></span></div>
  <Programme/>
  <div className="rail">03 / Delegate guide <span className="rule"></span></div>
  <section className="grid" aria-label="Delegate guide">
    <button onClick={()=>show("Before the summit")}><strong>Before the summit</strong>
      Learn what to research before your first session.<b>Preparation checklist ↗</b></button>
    <button onClick={()=>show("On the floor")}><strong>On the floor</strong>
      Take the floor, respond to a proposal and build support.<b>Speaking guide ↗</b></button>
    <button onClick={()=>show("School delegations")}><strong>School delegations</strong>
      Organise a group from your school or college.<b>Adviser notes ↗</b></button>
  </section>
  <div className="rail">04 / Common questions <span className="rule"></span></div>
  <section className="faq" aria-label="Common questions">
    <details><summary>Can I attend as a first-time delegate?</summary>
    <p>IRIS Prism is designed for school and college students. If you’re new to MUN, start with the <a href="/assets/dossier.txt" download>Prism delegate dossier ↓</a> for an introduction to committee procedure. Detailed eligibility criteria will follow.</p></details>
    <details><summary>Do all IRIS events follow the same format?</summary>
    <p>Each event has its own format and programme. IRIS Prism takes place online. Visit <a href="/events">our events page</a> for announcements.</p></details>
    <details><summary>Can I reserve a seat for IRIS Prism?</summary>
    <p>Check <a href="/prism#interest">IRIS Prism registration status ↗</a> for application dates and instructions.</p></details>
  </section>

  <section id="sponsorship" aria-labelledby="partner-title">
    <div className="rail">05 / Sponsorship <span className="rule"></span> {partnerLabel}</div>
    <div className="partner-layout">
      <div className="invitation">
        <small>IRIS Summit / Partnership brief</small>
        <h2 id="partner-title">Before the<br/>reveal.</h2>
        <p>The next name on the IRIS programme is still under seal. We’re inviting partners to join {partnerLabel} before the announcement.</p>

        <div className="actions"><a className="accent" href="/sponsorship">Explore sponsorship ↗</a>
        <a className="outline" href="/assets/partnership-brief.txt" download>Download brief ↓</a></div>
      </div>
      <div className="ledger">
        <div className="ledger-head"><small>Partner benefits</small><button id="compare" type="button">Expand all +</button></div>
      {tiers.map((tier,i)=><details key={tier.name} className="tier" open={!i}>
        <summary><small>0{i+1}</small><span>{tier.name}</span><b>{tier.price}</b></summary>
        <div><p>{i?"Includes all "+tiers[i-1].name+" benefits, plus":"Your partnership includes"}</p>
        <ul>{tier.items.map(item=><li key={item}>{item}</li>)}</ul>
        <button className="draft" data-event={partnerLabel} data-name={tier.name} data-price={tier.price}>Download enquiry draft ↓</button></div>
      </details>)}
      </div>
      <div className="note"><small>Where your support goes</small><p>Sponsorship funds first cover the costs of {partnerLabel}. We’ll donate the entire remaining balance to a charitable cause.</p></div>
      <div className="note"><small>Plan a conversation</small><p>Have a different partnership in mind? We’d be glad to meet or arrange a short call to hear your priorities and shape a package together.</p><small>Enquiry drafts download to your device. <a href="/contact#write">Contact the Secretariat ↗</a></small></div>
    </div>
  </section>
  <section className="thought" aria-label="Closing reflection">
    <small>IRIS Summit　 /　 On negotiation</small>
    <blockquote>“The hardest sentence to write is the one two opposing delegations can both sign.”</blockquote>
  </section>
</main></>
}
function Teams(){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>mountEngraving(canvas.current!),[])
  return <><main>
  <section className="front" aria-labelledby="team-title">
    <canvas ref={canvas} id="engraving" aria-hidden="true"/>
    <div className="front-copy">
      <small>IRIS Summit &nbsp; / &nbsp; Our people</small>
      <h1 id="team-title">Secretariat <i>&amp;</i> Teams</h1>
      <p>Meet the people behind IRIS Summit.</p>
    </div>
  </section>
  <Directory/>
  <section id="contact" className="closing">
 <small>IRIS Summit</small>
 <p>“The work of bringing a room together begins long before the first motion.”</p>
 <a href="/sponsorship">Partner with IRIS →</a>
</section></main></>
}
if(typeof document!=="undefined"){
 const root=document.getElementById("root")!
 const app=<App path={location.pathname}/>
 if(root.hasChildNodes())hydrateRoot(root,app)
 else createRoot(root).render(app)
}
