import {CampaignEditor} from "./CampaignEditor"
import {useState} from "react"
import {createRoot} from "react-dom/client"
import {keys,label,Social,socialUrl} from "./Social"
import {Portrait,mediaPhoto} from "./Directory"

const initial=window.IRIS_TEAM||[]
const revision=document.querySelector<HTMLMetaElement>('meta[name="roster-version"]')
async function webp(file:File,limit:number){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)
  throw Error('Choose a WebP, JPEG or PNG up to 15 MB.')
 const img=await createImageBitmap(file)
 try{
  const scale=Math.min(1,limit/Math.max(img.width,img.height))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.width*scale))
  canvas.height=Math.max(1,Math.round(img.height*scale))
  canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)
  const result=canvas.toDataURL('image/webp',.91)
  if(!result.startsWith('data:image/webp;')||result.length>4200000)throw Error('Use a smaller image in a browser with WebP support.')
  return result
 }finally{img.close()}
}
function Editor(){
 const [people,setPeople]=useState(initial)
 const [ca,setCA]=useState(false)
 const [index,choose]=useState(()=>initial.findIndex(m=>m.group!=="ca"))
 function switchGroup(value:boolean){
  setCA(value)
  choose(people.findIndex(m=>(m.group==="ca")===value))
  notice("")
 }
 const [busy,setBusy]=useState(false)
 const [message,notice]=useState("")
 const [saved,setSaved]=useState(initial.length)
 const member=people[index]
 function edit(patch:Partial<typeof member>){
  notice("")
  setPeople(old=>old.map((m,i)=>i===index?{...m,...patch}:m))
 }
 function add(){
  choose(people.length)
  setPeople([...people,{group:ca?"ca":member?.group||"secretariat",role:ca?"Campus Ambassador":"",name:"",image:""}])
  notice("")
 }
 const issue=people.findIndex((m,i)=>!m.role.trim()||((i>=saved||m.group==="ca")&&!m.name?.trim())||keys.some(k=>m.socials?.[k]?.trim()&&!socialUrl(k,m.socials[k])))
 async function save(){
  if(issue>=0||busy)return
  setBusy(true)
  try{
   const res=await fetch('/__iris_team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({people,version:revision?.content})})
   const result=await res.json()
   if(!res.ok)throw Error(result.error)
   if(revision)revision.content=result.version
   setPeople(result.people)
   setSaved(result.people.length)
   notice("Saved to public/team. Refresh the Teams page to review.")
  }catch(e){notice(e instanceof Error?e.message:"Save failed.")}
  finally{setBusy(false)}
 }
 async function upload(file:File){
  setBusy(true)
  try{edit({image:await webp(file,ca?640:1600),trimBlack:false})}
  catch(e){notice(e instanceof Error?e.message:"Unable to open this photo.")}
  finally{setBusy(false)}
 }
 return <><small>IRIS Summit　 /　 Local editor</small><CampaignEditor/>
 <div className="editor-switch">{[false,true].map(value=><button key={String(value)} type="button" disabled={busy} aria-pressed={ca===value} onClick={()=>switchGroup(value)}>{value?"Campus Ambassadors":"Team profiles"}</button>)}</div>
 <div className="heading"><h1>{ca?"Campus Ambassadors":"Team profiles"}</h1><button disabled={busy} type="button" className="accent" onClick={add}>{ca?"+ Add CA":"+ Add member"}</button></div>
 <p>Save all changes writes the roster and new WebP photos to this project. Only add details approved for publication.</p>
 {ca&&<p>Only the name, portrait and Campus Ambassador title appear on the public page. This does not create a staff account.</p>}
 {!member&&<p>Use the add button above to create your first entry.</p>}
 {member&&<form onSubmit={e=>{e.preventDefault();save()}}>
 <fieldset disabled={busy}>
 <label className="wide">Member<select aria-label="Member" value={index} onChange={e=>{choose(Number(e.target.value));notice("")}}>{people.map((m,i)=>(m.group==="ca")===ca&&<option key={i} value={i}>{i+1}. {m.name||m.role||'New member'} · {m.group}</option>)}</select></label>
 <div className="preview"><span className="mount"><Portrait key={index+":"+member.trimBlack+":"+member.image?.slice(-48)} member={member} preview={member.image}/><img className="seal" src="/assets/logo.webp" alt=""/></span></div>
 <div className="fields">
 {!ca&&<label>Team<select aria-label="Team" value={member.group} onChange={e=>edit({group:e.target.value})}><option value="secretariat">Secretariat</option><option value="advisory">Advisory Board</option><option value="usg">USGs</option></select></label>}
 <label>Name<input required={index>=saved} value={member.name||""} onChange={e=>edit({name:e.target.value})}/></label>
 {!ca&&<label>Position<input required value={member.role} onChange={e=>edit({role:e.target.value})}/></label>}
 <label>Photo · {ca?"512 × 640":"1080 × 1350"} recommended<input type="file" accept="image/webp,image/jpeg,image/png" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)upload(file)}}/></label>
 <label>Public asset from the portal<input key={index+':'+member.image?.slice(-48)} placeholder="Paste an IRIS image link" defaultValue={member.image?.startsWith('/media/')?member.image:''} onChange={e=>{
  const raw=e.target.value.trim()
  if(!raw)return
  try{
   const url=new URL(raw,location.origin)
   if((url.origin===location.origin||url.origin==='https://iris-summit.ayushs-official-0.workers.dev')&&mediaPhoto(url.pathname)&&!url.search&&!url.hash){
    edit({image:url.pathname,trimBlack:false})
    return
   }
  }catch{}
  notice("Paste a JPEG, WebP or PNG link copied from Public assets.")
 }}/></label>
 <label><input type="checkbox" checked={member.trimBlack===true} onChange={e=>edit({trimBlack:e.target.checked})}/> Trim embedded black borders</label>
 </div>
 {!ca&&<><label className="wide">Biography<textarea rows={4} value={member.bio||""} onChange={e=>edit({bio:e.target.value})}/></label>
 <small className="wide">Social links　 /　 Leave blank to hide</small>
 {keys.map(key=><label key={key}>{label(key)}<input type="url" placeholder={key==="whatsapp"?"https://wa.me/919876543210":"https://…"} value={member.socials?.[key]||""} onChange={e=>edit({socials:{...member.socials,[key]:e.target.value}})}/></label>)}
 <Social links={member.socials} name={member.name||member.role}/></>}
 {issue>=0&&<p className="wide" role="alert">Check member {issue+1}. Enter a name and position for new members and use full HTTPS social links.</p>}
 <button className="accent wide" disabled={issue>=0}>Save all changes</button>
 {index>=saved&&<button type="button" className="outline" onClick={()=>{setPeople(people.filter((_,i)=>i!==index));choose(people.findIndex((m,i)=>i!==index&&(m.group==="ca")===ca))}}>Discard new member</button>}
 </fieldset></form>}
 <p role="status">{busy?"Processing…":message}</p></>
}
createRoot(document.getElementById("root")!).render(<Editor/>)
