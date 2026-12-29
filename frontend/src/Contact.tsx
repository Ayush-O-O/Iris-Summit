import {useState,type FormEvent} from "react"
import {register} from "./Events"
import {networks} from "./Social"

const roles=["Chief of Delegate Affairs","Delegate Affairs","Founder","President","Advisor"]
const phones=["7061760200","9334241135","7858886517","7050114104","7739433709"]
const email="iris.summit.27@gmail.com", instagram="iris_summit_27"
function Icon({type}:{type:"whatsapp"|"instagram"|"email"}){
 return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">{type==="email"?<path d="M2 5h20v14H2zM2 5l10 8L22 5"/>:networks[type].icon}</svg>
}
function Channels(){
 return <div className="irisChannels">
 <a href={"mailto:"+email}><Icon type="email"/>{email}</a>
 <a href={"https://www.instagram.com/"+instagram} rel="noopener noreferrer" target="_blank"><Icon type="instagram"/>@{instagram} <span aria-hidden="true" style={{fontFamily:"monospace"}}>↗</span></a>
 </div>
}
export function Footer(){
 return <footer className="irisFoot">
 <div className="footIntro"><a className="brand" href="/"><img src="/assets/logo.webp" alt=""/>IRIS Summit</a>
 <p>Bridging diplomacy.<br/><i>Shaping constitutional prestige.</i></p>
 <a className="accent" href={register}>Register Now ↗</a></div>
 <div><small>Explore IRIS</small>
 <a href="/">Home</a><a href="/about">Our story</a><a href="/events">All events</a><a href="/committees">Committees &amp; Councils</a><a href="/delegate-portal">Delegate Portal</a></div>
 <div><small>Get involved</small><a href="/teams">Secretariat &amp; Teams</a><a href="/campus-ambassador">Campus Ambassadors</a><a href="/fundraiser">Fundraiser</a><a href="/sponsorship">Sponsorship</a><a href="/contact">Contact us</a></div>
 <div><small>Secretariat desk</small><Channels/><a className="waDesk" href="/contact#helplines"><Icon type="whatsapp"/>WhatsApp helplines ↗</a></div>
 <div className="base"><span>© {new Date().getFullYear()} IRIS Summit. All rights reserved.</span><a href="#top">Back to top ↑</a></div>
 </footer>
}
function Stamp(){
 return <svg viewBox="0 0 390 215" className="dispatchStamp" aria-hidden="true">
 <g transform="rotate(8 266 102)">
 <rect x="190" y="16" width="152" height="180" fill="#fff6dd" stroke="#f9ebd4" strokeWidth="10" strokeDasharray="5 5"/>
 <rect x="197" y="23" width="138" height="166" stroke="#914354" strokeWidth="2" fill="#f2d1c4"/>
 {Array.from({length:26},(_,i)=><ellipse key={i} cx="266" cy="106" rx="64" ry="49" fill="none" strokeWidth=".5" stroke="#9a4c57" transform={'rotate('+i*7+' 266 106)'}/>)}
 <defs><clipPath id="postEmblem"><circle cx="266" cy="106" r="46"/></clipPath></defs><circle cx="266" cy="106" r="48" fill="#f8ead2"/><image href="/assets/logo.webp" x="212" y="55" width="108" height="108" clipPath="url(#postEmblem)"/>
 <g fontFamily="Georgia" fontSize="13" letterSpacing="3" textAnchor="middle" fill="#722c3d"><text x="266" y="39">IRIS SUMMIT</text><text x="266" y="184">POST</text></g></g>
 <g transform="rotate(-11 140 122)" opacity=".76" fill="none" stroke="#5c372e">
 {[0,1,2,3,4].map(i=><path key={i} d="M26 98q24 -12 48 0t48 0t48 0t48 0t48 0" transform={'translate(0 '+i*11+')'}/>)}
 <circle cx="137" cy="121" r="70" strokeWidth="2"/><circle cx="137" cy="121" r="64"/><circle cx="137" cy="121" r="44"/>
 <path id="officeArc" d="M83 121a54 54 0 0 1 108 0"/>
 <text stroke="none" fill="#45241e" fontSize="12" fontFamily="Georgia" letterSpacing="2"><textPath href="#officeArc" textAnchor="middle" startOffset="50%">SECRETARIAT</textPath></text></g>
 </svg>
}
function Compose(){
 const [via,choose]=useState("email")
 const [hint,set]=useState("")
 function open(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const data=new FormData(e.currentTarget)
  const read=(key:string)=>String(data.get(key)||"").trim()
  const subject=read("subject")
  if(!subject||!read("note")||!read("name"))return set("Enter your name, subject and message.")
  const text=read("note")+"\n\n"+read("name")+"\n"+read("reply")
  const encode=encodeURIComponent
  if(via==="email")location.href="mailto:"+email+"?subject="+encode(subject)+"&body="+encode(text)
  else window.open("https://wa.me/91"+via+"?text="+encode(subject+"\n\n"+text),"_blank","noopener,noreferrer")
  set(via==="email"?"Finish sending in your email app. If it didn’t open, email "+email+" directly.":"Review and send in WhatsApp. If it didn’t open, use a helpline above.")
 }
 return <section className="correspond compose" id="write">
 <div><small>02　/　Correspondence</small><h2>Write to <i>IRIS.</i></h2>
 <p>Include the event name and, if relevant, your committee or school. Keep passwords, verification codes and payment screenshots out of your message.</p></div>
 <form onSubmit={open} onChange={()=>set("")}>
 <label>Full name<input required name="name" autoComplete="name" maxLength={80}/></label>
 <label>Reply email<input required type="email" name="reply" autoComplete="email" maxLength={150}/></label>
 <label className="wide">Subject<input required name="subject" maxLength={100} placeholder="e.g. School delegation for IRIS Prism"/></label>
 <label className="wide">Message<textarea name="note" required maxLength={900} rows={5}/></label>
 <label className="wide">Open draft in<select value={via} onChange={e=>choose(e.target.value)}><option value="email">Email</option>{phones.map((n,i)=><option key={n} value={n}>WhatsApp · {roles[i]}</option>)}</select></label>
 <div className="wide"><button className="accent">Open {via==="email"?"email":"WhatsApp"} draft ↗</button><p role="status">{hint||"Review and send from your chosen app."}</p></div>
 </form></section>
}
export function Contact(){
 return <main className="irisDesk"><div className="rail">IRIS Summit <span className="ticks"/> Contact the Secretariat</div>
 <section className="correspond deskHead"><div><small>Office of the Secretariat</small><h1>Get in <i>touch.</i></h1>
 <p>First conference? Bringing a school delegation? Reach the IRIS team for help with registration, committees and partnerships.</p>
 <div className="actions"><a href="#write" className="accent">Write a message ↓</a><a className="outline" href="#helplines">Helplines ↓</a></div></div><Stamp/></section>
 <section className="correspond" id="helplines"><div><small>01　/　Direct lines</small><h2>Secretariat <i>desk.</i></h2>
 <p>Choose any line to call or start a WhatsApp chat. For formal enquiries, email the Secretariat.</p><Channels/></div>
 <div>{phones.map((n,i)=><div className="phoneLine" key={n}><span>{roles[i]}</span><a href={"tel:+91"+n} aria-label={"Call "+roles[i]}>Call ↗</a><a target="_blank" rel="noopener noreferrer" href={"https://wa.me/91"+n} aria-label={"WhatsApp "+roles[i]}><Icon type="whatsapp"/> WhatsApp ↗</a></div>)}</div></section>
 <Compose/></main>
}
export function DelegatePortal(){
 return <main className="irisDesk"><section className="correspond deskHead"><div><small>IRIS Summit　/　Delegate access</small><h1>Delegate <i>Portal</i></h1>
 <p>First time here? Activate your account with your registration email. Open an event to apply or track your registration. Once approved, you’ll see your delegate dashboard.</p>
 <div className="actions"><a href="/portal/index.html?entry=delegate" className="accent">Delegate sign in ↗</a><a href="/portal/index.html?entry=delegate&amp;activate=1" className="outline">Activate account ↗</a><a href="/contact" className="outline">Get help ↗</a></div></div><Stamp/></section></main>
}
