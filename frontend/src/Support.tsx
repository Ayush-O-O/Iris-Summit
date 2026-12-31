import {partner,partnerLabel,eventUrl} from "./Events"
import {useState,useEffect} from "react"
import campaign from "../campaign.json"
import tiers from "./tiers.json"

function Plate({bridge}:{bridge:boolean}){
 const lines=(n:number)=>Array.from({length:n},(_,i)=>i)
 return <svg viewBox="0 0 560 440" className="copper" aria-hidden="true" fill="none" stroke="currentColor">
 <defs>
 <pattern id="etched" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 0V4" stroke="#693d33" strokeWidth="1.3"/></pattern>
 <radialGradient id="sun"><stop stopColor="#f8d6b8"/><stop offset="1" stopColor="#d58a94"/></radialGradient>
 <path id="rim" d="M95 226a185 185 0 1 1 370 0"/>
 </defs>
 <circle cx="280" cy="226" r="193" strokeDasharray="1 6"/>
 <text fontFamily="Georgia" letterSpacing="4" fontSize="12" stroke="none" fill="#853746"><textPath href="#rim" startOffset="50%" textAnchor="middle">IRIS　 •　 SUMMIT</textPath></text>
 <circle cx="280" cy="226" r="162" strokeWidth=".6"/>
 <circle cx="280" cy="226" r="106" fill="url(#sun)" stroke="#a34f5e"/>
 <g stroke="#873748" strokeWidth=".65">{lines(144).map(i=><path key={i} d={'M280 124V'+(i%4?74:60)} transform={'rotate('+i*2.5+' 280 226)'}/>)}</g>
 <g strokeWidth=".55" opacity=".6">{lines(13).map(i=><ellipse key={i} cx="280" cy="226" rx="246" ry="82" transform={'rotate('+(i*.55-14)+' 280 226)'}/>)}</g>
 {bridge?<g stroke="#56382b">
 {lines(30).map(i=><path key={i} d={'M'+(86+i*13.4)+' 277v-'+(22+104*Math.pow(Math.abs(i-15)/15,2))} strokeWidth="1.6"/>)}
 <path d="M21 242L83 143Q280 350 477 143L539 242" strokeWidth="3"/>
 <path d="M21 252L83 153Q280 360 477 153L539 252"/>
 {[72,466].map(x=><g key={x} transform={'translate('+x+' 120)'} fill="#f9e8cd"><path d="M0 179V17H22V179M-4 17L11 0L26 17ZM-6 179H28V187H-6Z"/><path d="M10 17H22V179H10Z" fill="url(#etched)"/><path d="M-4 28H26M-4 32H26M-4 153H26M-4 157H26"/></g>)}
 <path d="M30 274H530V287H30Z" fill="#efd4ae"/><path d="M30 277H530V284H30Z" fill="url(#etched)"/>
 {lines(23).map(i=><path key={i} d={'M'+(65+i*7)+' '+(316+i*3)+'h'+(430-i*14)} strokeDasharray="43 3 16 9 23 6" strokeDashoffset={i*11} strokeWidth=".8"/>)}
 </g>:<g stroke="#493225" strokeWidth="1.6" strokeLinejoin="round">
 <path fill="#fff2db" d="M286 235Q269 147 363 70Q337 113 364 174Q381 226 320 262Z"/>
 {lines(9).map(i=><path key={i} d={'M309 241Q'+(370-i*6)+' 187 353 '+(89+i*8)} strokeWidth=".8"/>)}
 <path fill="#fff6e4" d="M96 334L209 249C182 195 145 145 108 119Q194 113 279 206Q305 234 343 217C368 200 389 204 402 223L429 231L400 237C357 249 347 318 241 299L160 358L164 330L119 347L136 322Z"/>
 <path d="M113 119Q223 146 274 250Q221 260 184 210L191 207L165 185L174 185L144 162L156 164L128 141L141 144Z" fill="#f9ecd5"/>
 {lines(14).map(i=><path key={i} d={'M'+(125+i*5)+' '+(125+i*6)+'Q'+(211+i*2)+' '+(160+i*6)+' 263 244'} strokeWidth=".68"/>)}
 <path d="M118 324L230 265L148 319L221 282L171 339L241 294Q320 316 364 260Q316 301 236 269Z" fill="url(#etched)" strokeWidth=".6"/>
 <circle cx="385" cy="221" r="2.6" fill="#382a20"/>
 <path d="M411 216Q426 260 487 274M425 245Q438 227 432 208Q415 220 425 245M436 255Q408 251 402 263Q422 274 436 255M451 263Q466 245 459 230Q443 241 451 263M464 269Q437 268 433 287Q457 286 464 269M472 271Q485 260 505 266Q488 280 472 271" fill="#aaa378"/>
 </g>}
 </svg>
}
function Contributions({campaign}:{campaign:Gift}){
 const open=campaign.open,[amount,choose]=useState(""),[busy,lock]=useState(false),[message,note]=useState(""),[id,done]=useState(""),[copied,copy]=useState("")

 return <>
 <section className="folio" id="give"><div><small>01　/　Personal contributions</small><h2>{open?"Make a contribution.":"Before we open."}</h2>
 {!open?<p>Donations are closed. We’ll publish the UPI details here when the fundraiser opens. Please wait to send money.</p>:!id&&<>
 <p>Scan with your UPI app or copy the ID. Check the payee before confirming. Keep the transaction reference and a screenshot of the successful payment.</p>
 <img className="paycode" src={campaign.qr} alt="Scan to pay with your UPI app"/>
 <p>{campaign.payee} · {campaign.upi}</p>
 <button className="outline" onClick={async()=>{try{await navigator.clipboard.writeText(campaign.upi);copy("Copied")}catch{copy("Select the ID above to copy it.")}}}>Copy UPI ID</button> <span role="status">{copied}</span></>}
 </div>
 {!open?<div className="steps"><small>How it will work</small>
 <h3>01　Pay by UPI</h3><p>Choose your amount and pay using the QR or UPI ID on this page.</p>
 <h3>02　Submit proof</h3><p>Enter your name, email, amount and transaction reference. A payment screenshot is required.</p>
 <h3>03　Payment review</h3><p>The team will match your reference and screenshot against the receiving account before confirming the contribution.</p></div>
 :id?<div role="status"><h3>Proof received</h3><p>Your contribution is pending review. Keep this submission reference and do not pay again.</p><small>{id}</small></div>:
 <form onSubmit={async e=>{
 e.preventDefault()
 const data=new FormData(e.currentTarget)
 if((data.get("proof") as File).size>4000000)return note("Choose an image under 4 MB.")
 lock(true);note("")
 try{
 const res=await fetch("/api/contributions",{method:"POST",body:data}),result=await res.json()
 if(res.ok&&result.id)done(result.id)
 else note(result.error||"Unable to submit. Please keep your proof.")
 }catch{note("Could not confirm submission. Keep your reference and do not pay again.")}
 finally{lock(false)}
 }}>
 <small>Submit payment proof　/　All fields required</small>
 <div className="actions">{[250,500,1000,2500].map(n=><button key={n} type="button" className={amount===String(n)?"accent":"outline"} onClick={()=>choose(String(n))}>₹{n}</button>)}</div>
 <label>Amount paid (₹)<input required inputMode="decimal" name="amount" value={amount} onChange={e=>choose(e.target.value)} pattern="[1-9][0-9]{0,7}([.][0-9]{1,2})?" placeholder="Enter amount"/></label>
 <label>Full name<input name="name" autoComplete="name" required maxLength={100}/></label>
 <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
 <label>Transaction reference / UTR<input required name="utr" pattern="[a-zA-Z0-9]{8,35}" title="8 to 35 letters or digits"/></label>
 <label>Payment screenshot · PNG, JPEG or WebP up to 4 MB<input name="proof" required type="file" accept="image/png,image/jpeg,image/webp"/></label>
 <p>Hide balances and unrelated details. Leave the amount, payee and reference visible. IRIS will store your proof and contact details privately for payment review.</p>
 <button className="accent" disabled={busy}>{busy?"Submitting…":"Submit proof ↗"}</button><p role="alert">{message}</p>
 </form>}
 </section>
 <section className="folio wash"><div><small>02　/　Our founding commitment</small><h2>Where the money goes.</h2></div>
 <div><p>Harsh wanted the conference to help someone who might never sit in an IRIS committee. The plan is to donate the entire surplus after summit expenses to charity.</p><p>Direct gifts are separate from sponsorships and registration fees. We haven’t announced a beneficiary yet.</p><a className="outline" href="/about">Read our story ↗</a></div></section>
 </>
}
function Partners(){
 const [index,select]=useState(0)
 const tier=tiers[index]
 const draft="Dear IRIS Secretariat,\n\nWe would like to discuss the "+tier.name+" package ("+tier.price+") for "+partnerLabel+".\nOrganisation: \nPreferred placements: \nMaterials we can supply: \nProposed timeline: \n\nPlease confirm the benefits for "+partnerLabel+", the artwork deadlines and how to proceed.\n\nName and contact: "
 return <>
 <section className="folio" id="compare-tiers"><div><small>01　/　Partnership terms</small><h2>Choose a tier.</h2>
 {tiers.map((t,i)=><button key={t.name} aria-pressed={i===index} className="tier-line" onClick={()=>select(i)}>{t.name.split(" ")[0]}<small>{t.price}</small></button>)}
 </div><div aria-live="polite"><small>0{index+1}　/　{tier.name}</small>
 <h3>{["Recognition across IRIS channels","Campaign and award visibility","Title sponsorship"][index]}</h3>
 {tiers.slice(0,index+1).map(t=><div key={t.name}><small>{t===tier?"Included":"From "+t.name}</small><ul>{t.items.map(item=><li key={item}>{item}</li>)}</ul></div>)}
 <a className="accent" download={"IRIS-"+tier.name.split(" ")[0]+"-enquiry.txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(draft)}>Download enquiry draft ↓</a></div></section>
 <section className="folio wash"><div><small>02　/　Planning a partnership</small><h2>Before you commit.</h2>
 <p>These packages apply exclusively to {partnerLabel}. Agree on the exact placements, artwork and deadlines with the Secretariat before committing.</p></div>
 <div className="steps"><h3>What should we prepare?</h3><p>Start with your organisation’s name, preferred tier, campaign goals and any artwork deadlines. The enquiry draft above is editable and stays on your device. <a href="/contact#write"><u>Contact the Secretariat ↗</u></a></p>
 <h3>How will our support be used?</h3><p>Sponsorship helps cover the costs of {partnerLabel}. The plan is to donate the entire remaining surplus to charity.</p>
 <a href="/fundraiser" className="outline">Explore the fundraiser ↗</a></div></section>
 </>
}
type Gift={open:boolean;poster:string;goal:number;raised:number;upi:string;qr:string;payee:string}
const closed:Gift={...campaign,open:false,goal:0,raised:0,payee:''}
const inr=(n:number)=>'₹'+(n/100).toLocaleString('en-IN')
export function Support({sponsor}:{sponsor:boolean}){
 const [gift,setGift]=useState(closed)
 useEffect(()=>{
  if(sponsor)return
  const controller=new AbortController()
  fetch('/api/contributions',{cache:'no-store',signal:controller.signal}).then(r=>r.ok?r.json():closed)
   .then(data=>setGift({...closed,...data})).catch(()=>{})
  return ()=>controller.abort()
 },[sponsor])
 const file=sponsor?campaign.brochure:gift.poster
 return <main className="support">
 <div className="rail">IRIS Summit　/　{sponsor?"Sponsorship":"Fundraiser"}<span className="ticks"/> {sponsor?partnerLabel:"Community"}</div>
 <section className="folio cover"><div><small>{sponsor?"A partnership invitation":"The IRIS fundraiser"}</small>
 <h1>{sponsor?<>Join before<br/><i>the reveal.</i></>:<>Beyond the<br/><i>last gavel.</i></>}</h1>
 <p>{sponsor?<>The name is under seal. The invitation is open. Partner with IRIS Summit for {partnerLabel}, with three sponsorship tiers starting at ₹20,000.</>:"When the final session ends, what can we leave behind? At fourteen, our founder Harsh set out to make a student conference a way to give back."}</p>
 {!sponsor && gift.goal>0 && <p>{inr(gift.raised)} verified of {inr(gift.goal)} <progress aria-label="Fundraiser progress" max={gift.goal} value={gift.raised}/></p>}
 <div className="actions"><a className="accent" href={sponsor?"#compare-tiers":"#give"}>{sponsor?"Compare tiers ↓":"How to contribute ↓"}</a>
 {file?<a className="outline" target="_blank" rel="noopener" href={file}>{sponsor?"Open brochure ↗":"View poster ↗"}</a>:sponsor?<a className="outline" download href="/assets/partnership-brief.txt">Download brief ↓</a>:<a className="outline" href="/about">Founder's story ↗</a>}</div>{sponsor&&<a href={eventUrl(partner)}><small>Preview {partnerLabel} ↗</small></a>}</div>
 <Plate bridge={sponsor}/></section>
 {sponsor?<Partners/>:<Contributions campaign={gift}/>}
 </main>
}
