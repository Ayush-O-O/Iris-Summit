import {useEffect,useRef,useState} from 'react'

import {Social,type Links} from './Social'
import {edges} from './trim'

export const mediaPhoto = (path:string) => /^\/media\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|webp|png)$/.test(path)
const groups = [
  {id:'secretariat',title:'Secretariat',label:'Secretariat'},
  {id:'advisory',title:'Advisory Board',label:'Advisory Board'},
  {id:'usg',title:'Under-Secretaries-General',label:'USGs'}
]
type Member = {group:string;sectionRank?:number;role:string;name?:string;image?:string;focus?:string;bio?:string;socials?:Links;trimBlack?:boolean}
declare global {interface Window {IRIS_TEAM?:Member[]}}
const roster=typeof window!=='undefined'&&Array.isArray(window.IRIS_TEAM)?window.IRIS_TEAM.filter(m=>m?.role?.trim()):[]
const rank=(id:string)=>roster.find(m=>m.group===id)?.sectionRank ?? 3
groups.sort((a,b)=>rank(a.id)-rank(b.id))
const displayName=(m:Member)=>m.name?.trim()||'To be announced'

export function Portrait({member,full=false,preview}:{member:Member;full?:boolean;preview?:string}){
  const [crop,setCrop]=useState<number[]|null>(null)
  const [top,right,bottom,left,ratio]=crop||[0,0,0,0,.8]
  const w=1-left-right,h=1-top-bottom
  const loaded=!!crop
  const letters=member.name?.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'IR'
  let src=''
  try{
    const url=new URL(member.image||'',location.origin+'/')
    if(url.origin===location.origin && (url.pathname.startsWith('/team/photos/') || mediaPhoto(url.pathname)))src=url.href
  }catch{}
  if(preview?.startsWith("data:image/webp;base64,"))src=preview
  // Fit the visible photo inside the shared 4:5 window, preserving both axes.
  return <span className="print">
    {!loaded&&<span className="monogram">{letters}</span>}
    {loaded&&<img className="portrait-wash" src={src} alt="" aria-hidden="true"/>}
    <span className="portrait-fit" style={{width:Math.min(100,125*ratio)+"%",height:Math.min(100,80/ratio)+"%"}}>
      {src&&<img src={src} className={loaded?'photo ready':'photo'} loading={full?'eager':'lazy'}
        style={{width:100/w+"%",height:100/h+"%",top:-100*top/h+"%",left:-100*left/w+"%"}} alt={full?displayName(member):''}
        onLoad={event=>{
          const img=event.currentTarget
          const [t,r,b,l]=edges(img,member.trimBlack)
          setCrop([t,r,b,l,img.naturalWidth*(1-l-r)/(img.naturalHeight*(1-t-b))])
        }} onError={()=>setCrop(null)}/>}
    </span>
  </span>
}
function Profile({members,start,close}:{members:Member[];start:number;close:()=>void}){
  const [index,setIndex]=useState(start)
  const ref=useRef<HTMLDialogElement>(null)
  const member=members[index]
  const turn=(step:number)=>{
    ref.current?.scrollTo(0,0)
    ref.current?.querySelector(".profile-copy")?.scrollTo(0,0)
    setIndex(i=>(i+step+members.length)%members.length)
  }
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog id="folio" ref={ref} aria-labelledby="person" onClose={close}
    onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}
    onKeyDown={e=>{if(e.key==='ArrowLeft')turn(-1);if(e.key==='ArrowRight')turn(1)}}>
    <button id="dismiss" aria-label="Close profile" onClick={()=>ref.current?.close()}>×</button>
    <div className="spread">
      <div id="full-photo"><Portrait key={index} member={member} full/></div>
      <div className="leaf">
        <small id="division">{groups.find(g=>g.id===member.group)?.title}</small>
        <div className="profile-copy" aria-live="polite"><h2 id="person">{displayName(member)}</h2><p id="position">{member.role}</p>{member.bio?.trim()&&<p id="story">{member.bio}</p>}
        <Social links={member.socials} name={displayName(member)}/></div>
        <div className="turn">
          <button disabled={members.length===1} aria-label="Previous profile" onClick={()=>turn(-1)}>←</button>
          <small id="index">{index+1} / {members.length}</small>
          <button disabled={members.length===1} aria-label="Next profile" onClick={()=>turn(1)}>→</button>
        </div>
      </div>
    </div>
  </dialog>
}
export function Directory(){
  const [filter,setFilter]=useState('all')
  const [query,setQuery]=useState('')
  const [list,setList]=useState(false)
  const [active,setActive]=useState<number|null>(null)
  const all=useRef<HTMLButtonElement>(null)
  const sections=groups.filter(g=>filter==='all'||g.id===filter).map(g=>({
    ...g, people:roster.filter(m=>m.group===g.id && (m.role+' '+(m.name||'')).toLowerCase().includes(query.trim().toLowerCase()))
  })).filter(g=>g.people.length)
  const visible=sections.flatMap(g=>g.people)
  return <section className="team-directory" id="directory" aria-label="Organising committee directory">
    <link rel="stylesheet" href="/team/profiles.css" precedence="profiles"/>
    <div className="team-controls">
      <div className="team-filters" role="group" aria-label="Filter teams">
        {[{id:'all',label:'All teams'},...groups].map(g=><button key={g.id} ref={g.id==='all'?all:null}
          data-filter={g.id} onClick={()=>setFilter(g.id)} aria-pressed={filter===g.id}>{g.label}</button>)}
      </div>
      <div className="tools">
        <label className="team-search"><input type="search" aria-label="Search by name or role" placeholder="Search name or role" autoComplete="off" maxLength={100} value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <button id="layout" aria-label="List view" aria-pressed={list} title={list?'Portrait view':'List view'} onClick={()=>setList(!list)}><span/></button>
      </div>
    </div>
    <p className="team-status" role="status">{query.trim()?visible.length+' matching profile'+(visible.length===1?'':'s'):''}</p>
    <div id="team-groups" className={list?'list':''}>
      {sections.map(g=><section key={g.id} className={'team-group '+g.id} aria-labelledby={g.id+'-title'}>
        <div className="group-heading"><h3 className="group-title" id={g.id+'-title'}>{g.title}</h3><small className="group-count">{String(g.people.length).padStart(2,'0')}</small></div>
        <div className="member-grid">{g.people.map(m=>
          <div className="profile-entry" key={roster.indexOf(m)}>
          <button className="member-card" aria-haspopup="dialog" onClick={()=>setActive(visible.indexOf(m))}>
            <span className="mount"><Portrait member={m}/><img className="seal" alt="" src="/assets/logo.webp"/></span>
            <span className="caption"><span className="role">{m.role}</span><span className="name">{displayName(m)}</span><span className="expand" aria-hidden="true">↗</span></span>
          </button>
          <Social links={m.socials} name={displayName(m)}/>
          </div>)}</div>
      </section>)}
    </div>
    {!visible.length&&<div className="team-empty"><h3>No matching profiles</h3><p>Try a different search or choose All teams.</p>
      <button className="outline" onClick={()=>{setFilter('all');setQuery('');all.current?.focus()}}>Clear search and filters</button></div>}
    {active!==null&&<Profile start={active} members={visible} close={()=>setActive(null)}/>}
  </section>
}
