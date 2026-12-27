import {useEffect,useRef,useState} from 'react'

const chapters=[
 {date:"Around 27 July 2025",title:"His first committee.",text:[
 "At his first Model United Nations conference, Harsh Aditya sat in MCC. When it ended, he wanted to do the whole thing again.",
 "There’s a particular feeling on the way home from a conference you loved. The debate is over, but you’re still thinking of the perfect reply. You’ve only just said goodbye and you’re already wondering when you’ll see everyone again."
 ]},
 {date:"The conferences that followed",title:"One more day.",text:[
 "Harsh went on to attend many more MUNs. Somewhere along the way, he began to think about the people who made those days possible.",
 "What would he put on the agenda? Who would he ask to join him? And how could he make a first-time delegate feel, by the closing ceremony, that they wished they had just one more day?"
 ]},
 {date:"2026　/　The founding",title:"A name for the dream.",text:[
 "This year, at fourteen, Harsh decided to organise a conference of his own. He gave it a name. IRIS.",
 "That’s where the rest of us enter the story. A committee has to be chosen. A question needs an answer. Someone has to write the invitation. Little by little, the conference Harsh imagined is becoming one we can invite you to."
 ]},
 {date:"Our purpose",title:"Beyond the room.",text:[
 "There was one person Harsh had in mind who wouldn’t be on the delegate list. Someone who might never attend a Model United Nations conference, or even hear the name IRIS.",
 "In committee, we ask what can be done about the problems people face. Harsh wanted the conference itself to be one small answer. Our plan is to cover the costs of organising and running IRIS, then donate the entire remaining surplus to charity."
 ]}
]

// A decorative, hand-drawn name treatment, not a scanned signature.
function SignOff(){
 return <svg className="archive-sign" viewBox="0 0 318 95" aria-hidden="true">
 <g strokeLinecap="round" strokeLinejoin="round">
 <path pathLength="1" d="M9 58Q52 -24 40 20L16 72M9 50Q57 35 73 34M48 67Q91 -9 72 14Q59 33 49 61Q51 65 66 53C75 40 85 43 72 56S59 52 79 46Q65 68 85 51L92 43L85 59Q94 39 103 47L111 42Q98 47 108 53T98 59Q110 65 122 44Q149 -4 130 23L109 64Q134 36 126 54T144 51"/>
 <path pathLength="1" d="M137 71Q206 -23 196 18L177 67Q177 70 190 57M142 53Q175 42 211 40M213 49Q205 41 195 56T215 48Q246 -7 225 27L205 61Q208 67 228 48Q213 71 237 49L252 23L232 62Q238 64 253 48Q245 71 268 46Q243 100 233 83Q229 75 276 53Q291 39 287 49Q267 70 277 54L291 45Q278 68 308 47M228 37l2 -2M226 44L264 38"/>
 <path pathLength="1" d="M23 83Q130 65 288 70Q206 70 146 83"/>
 </g></svg>
}

function Correspondence(){
 return <svg className="archive-art" viewBox="0 0 660 490" aria-hidden="true">
 <defs>
  <pattern id="fine-lines" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><path d="M0 0V4" stroke="#84514a" strokeWidth=".8"/></pattern>
  <linearGradient id="wax" x2=".7" y2="1"><stop stopColor="#e9a5a9"/><stop offset=".5" stopColor="#b45363"/><stop offset="1" stopColor="#722936"/></linearGradient>
  <linearGradient id="flap" x2=".15" y2="1"><stop stopColor="#fff5dc"/><stop offset="1" stopColor="#e8c6a2"/></linearGradient>
 </defs>
 <g stroke="#906143" strokeWidth=".7" opacity=".64">
  <path d="M28 250H628M314 9V480" strokeDasharray="4 6"/>
  <circle cx="314" cy="250" r="211" strokeDasharray="2 5"/>
  {Array.from({length:20},(_,i)=><ellipse key={i} cx="314" cy="250" rx="287" ry="130" transform={'rotate('+(i*1.9-18)+' 314 250)'}/>)}
 </g>
 <g transform="rotate(-9 300 240)" stroke="#76513e" strokeLinejoin="round">
  <g className="archive-sheet">
   <rect x="173" y="72" width="364" height="289" fill="#fff8e9"/>
   <rect x="182" y="81" width="346" height="271"/>
   <text x="355" y="111" textAnchor="middle" fontFamily="Georgia" fontSize="17" letterSpacing="5" fill="#653a31" stroke="none">IRIS Summit</text>
   <path d="M197 124H513M197 128H513"/>
  </g>
  <g transform="rotate(14 312 265)">
   <rect x="92" y="150" width="429" height="260" fill="url(#fine-lines)" stroke="none"/>
   <rect x="85" y="140" width="429" height="260" fill="#f4dbba"/>
   <path d="M85 140L299 301L514 140V400H85Z" fill="url(#fine-lines)"/>
   <path d="M85 400L289 244Q299 236 309 244L514 400Z" fill="url(#flap)"/>
   <path d="M85 140L289 290Q299 298 309 290L514 140Z" fill="#71493226"/>
   <path d="M85 140L288 281Q299 289 310 281L514 140Z" fill="url(#flap)" strokeWidth="1.5"/>
   <path d="M102 146L299 281L497 146Z" strokeDasharray="4 3" stroke="#a37756"/>
   <text x="299" y="187" textAnchor="middle" fontFamily="Georgia" fontSize="29" fontStyle="italic" stroke="none" fill="#482e29">Dear Delegate,</text>
   <g transform="translate(299 279)" stroke="#732538">
    <path d="M-46 0Q-51 -19 -35 -32T-6 -46Q8 -53 23 -43T46 -15Q51 7 44 20T18 44Q1 53 -18 45T-43 24Z" fill="url(#wax)"/>
    <circle r="39" fill="url(#wax)" strokeWidth="2"/><circle r="35" stroke="#efb5a4"/>
    {Array.from({length:24},(_,i)=><ellipse key={i} rx="31" ry="22" stroke="#efb5a4" strokeWidth=".45" transform={'rotate('+i*7.5+')'}/>)}
    <text textAnchor="middle" y="12" fill="#ffdbbf" stroke="none" fontFamily="Georgia" fontSize="37">I</text>
   </g>
  </g>
 </g>
 <g transform="translate(598 107) rotate(20)" stroke="#382821">
  <rect x="-11" width="22" height="229" rx="10" fill="#342826"/>
  <path d="M-6 10V214M-3 8V214" stroke="#c19c71"/>
  <path d="M-12 33H12V39H-12ZM-12 207H12V214H-12Z" fill="#d8a66c"/>
  <path d="M-9 217H9L13 242L0 274L-13 242Z" fill="#f5cd8f"/>
  <path d="M-6 221L-9 241L0 266L9 241L6 221M0 274V241"/><circle cy="241" r="2.5" fill="#382821"/>
 </g>
 </svg>
}

function FoundingLetter(){
 return <article className="founder-letter">
  <div className="letterhead"><img src="/assets/logo.webp" alt=""/><small>IRIS Summit<br/>Office of the Founder</small></div>
  <h2 id="letter-title">Dear Delegate,</h2>
  <p>I am fourteen years old, and this is a dream I have been carrying for quite some time.</p>
  <p>Around the 27th of July, 2025, I attended my very first Model United Nations. My first committee was MCC, and at the time, I had little idea of how much that experience would come to mean to me.</p>
  <p>All I knew was that I wanted to do it again.</p>
  <p>And so I did.</p>
  <p>One conference became another, and then another. Along the way, I met extraordinary people and made memories I will carry for years. With every conference I attended, I fell a little more in love with the world of MUNs.</p>
  <p>But somewhere along that journey, a different kind of excitement began to grow within me. I started imagining what it would feel like to organise a conference of my own.</p>
  <p>I would think about the committees I wanted to have, the people I wanted to work with, the little details that would make the experience special and, most importantly, how I wanted every delegate to feel when it was all over.</p>
  <p>For a long time, it was simply something I would dream about.</p>
  <p><em>This year, I decided to give that dream a name.</em></p>
  <p>IRIS.</p>
  <p>From the very beginning, there was something I wanted to do differently.</p>
  <p>At every MUN, we spend hours discussing poverty, inequality, humanitarian crises and the countless challenges faced by people around the world. We write resolutions, deliver speeches and passionately defend the changes we believe the world needs.</p>
  <p>And I often found myself wondering, what if we could actually do something about it, however small?</p>
  <p>What if the very conference we attended to discuss these problems could contribute towards solving some of them?</p>
  <p>That thought became one of the most important reasons behind the creation of IRIS.</p>
  <p>My intention is to dedicate the surplus generated through this conference, after covering its organisational and operational expenses, to a charitable cause.</p>
  <p>Perhaps someone who has never heard of IRIS, who will never sit in one of our committees or know any of our names, might benefit from something we created together.</p>
  <p>And to me, there is something incredibly beautiful about that.</p>
  <p>I am still fourteen. I have a lot to learn, mistakes to make and experiences ahead of me. There are moments when the responsibility of building something like IRIS feels much bigger than I am.</p>
  <p>But I have never believed that a dream should have to wait for a certain age to be taken seriously.</p>
  <p>Today, watching people dedicate their time, effort and creativity to an idea that once existed only in my head is perhaps the most overwhelming part of this entire journey. To everyone who believed in me, sometimes even when I questioned myself, I will always be grateful.</p>
  <p>And to you, the person reading this letter, I have just one hope.</p>
  <p>Whether IRIS is your first conference or your fiftieth, I hope you find something here that stays with you long after the closing ceremony.</p>
  <p>Maybe it will be a friendship you never expected.</p>
  <p>Maybe it will be the courage to speak when you once would have remained silent.</p>
  <p>Or maybe, just maybe, you will go home with a dream of your own.</p>
  <p>And if that ever happens, I hope you remember that the conference you attended was once just an idea in the mind of a fourteen-year-old boy who loved MUNs a little too much.</p>
  <p><em>I once sat where you are about to sit.<br/>I once dreamed about what you are about to experience.<br/>And today, it is my greatest privilege to welcome you to IRIS.</em></p>
  <p>With gratitude, excitement and a heart full of dreams,</p>
  <SignOff/><small>Harsh Aditya　/　Founder, IRIS Summit</small>
 </article>
}

export function About(){
 const dialog=useRef<HTMLDialogElement>(null)
 const track=useRef<HTMLDivElement>(null)
 const [current,setCurrent]=useState(0)
 useEffect(()=>{
  const root=track.current!
  const entries=Array.from(root.querySelectorAll("article"))
  let frame=0
  function update(){
   frame=0
   const first=entries[0].getBoundingClientRect().top
   const last=entries[entries.length-1].getBoundingClientRect().top
   const line=innerHeight*.46
   root.style.setProperty("--read",String(Math.max(0,Math.min(1,(line-first)/(last-first||1)))))
   setCurrent(Math.max(0,entries.filter(e=>e.getBoundingClientRect().top<=line).length-1))
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update)}
  const observer=new IntersectionObserver(items=>{
   for(const item of items)if(item.isIntersecting)item.target.classList.add("signed")
  })
  observer.observe(dialog.current!.querySelector(".archive-sign")!)
  observer.observe(root.querySelector(".archive-sign")!)
  update()
  window.addEventListener("scroll",schedule,{passive:true})
  window.addEventListener("resize",schedule)
  return ()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener("resize",schedule);window.removeEventListener("scroll",schedule)}
 },[])
 function open(){
  dialog.current?.querySelector(".archive-sign")?.classList.remove("signed")
  dialog.current?.showModal()
  dialog.current?.scrollTo(0,0)
 }
 return <main className="archive">
  <link rel="stylesheet" href="/archive.css" precedence="archive"/>
  <div className="rail">IRIS Summit　/　Our story<span className="ticks"/>Founding archive</div>
  <section className="archive-opening">
   <div><small>Office of the Founder　 /　 2026</small>
   <h1>A delegate’s<br/><i>dream.</i></h1>
   <p>Harsh Aditya is fourteen. He went to his first MUN hoping to take part. He came home wanting to host one.</p>
   <div className="actions"><a className="accent" href="#chapter-1">Read our story ↓</a><button className="outline" onClick={open}>Founder's letter ↗</button></div></div>
   <button className="archive-envelope" aria-label="Open the founding letter" onClick={open}><Correspondence/></button>
  </section>
  <figure className="founder-aside" id="masala">
   <figcaption><small>Off the record　/　Founder’s note</small>
    <strong>Masala wins.<br/><i>Motion carried.</i></strong>
   </figcaption>
   <div><blockquote>“I’ll have a plain dosa,” I say, right up until the waiter arrives. Then it’s masala. Every single time.</blockquote>
    <p>So really, what were the chances I’d keep IRIS plain? My favourite part of planning each event is when someone says, “Okay, hear me out…” That’s usually where the masala comes in. I hope you have as much fun with it as we do.</p>
    <small>— Harsh Aditya　/　Founder, IRIS Summit</small>
   </div>
  </figure>
  <div className="rail">01　/　The beginning<span className="rule"/>July 2025 — 2026</div>
  <div ref={track}><div className="archive-history">
   <aside aria-label="Story chapters">
    <small>Chronology</small>
    <div className="archive-index">{chapters.map((c,i)=><a key={c.date} href={'#chapter-'+(i+1)} aria-current={i===current?'step':undefined}><small>0{i+1}</small>{c.title}</a>)}</div>
    <button onClick={open}>Open Harsh’s letter ↗</button>
   </aside>
   <div>{chapters.map((c,i)=><article key={c.date} id={'chapter-'+(i+1)}>
    <small>{c.date}</small><h2>{c.title}</h2>
    {c.text.map(line=><p key={line}>{line}</p>)}
   </article>)}</div>
   </div><section className="archive-note"><small>02　/　From the founder’s desk</small>
    <blockquote>“I once sat where you are about to sit.<br/>I once dreamed about what you are about to experience.”</blockquote>
    <SignOff/><small>Harsh Aditya　 /　 Founder</small>
    <button className="outline" onClick={open}>Read the full letter ↗</button>
   </section>
  </div>
  <section className="archive-end"><h2>What will you take home?</h2>
   <p>Maybe you’ll leave with a friend’s number scribbled in the margin of your notes. Maybe you’ll still be thinking about something you said on the floor. And maybe, on the way home, you’ll start planning a conference of your own.</p>
   <div className="actions"><a className="accent" href="/prism">Explore IRIS Prism ↗</a><a className="outline" href="/teams">Meet our team ↗</a></div>
  </section>
  <dialog ref={dialog} aria-labelledby="letter-title" onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>
   <div className="archive-toolbar"><small>Founding letter　/　2026</small><button autoFocus aria-label="Close letter" onClick={()=>dialog.current?.close()}>Close ×</button></div>
   <FoundingLetter/>
  </dialog>
 </main>
}
