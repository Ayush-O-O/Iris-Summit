import {useEffect,useState} from 'react'
const names={brochure:"Event 02 sponsorship brochure · PDF, 10 MB",poster:"Fundraiser poster · image, 5 MB",qr:"UPI payment QR · image, 5 MB"}
const keys=Object.keys(names) as (keyof typeof names)[]
type Config=Record<keyof typeof names|"upi",string>
export function CampaignEditor(){
 const [current,set]=useState<Config>(),[status,note]=useState(""),[busy,lock]=useState(false)
 const load=()=>fetch('/campaign.json',{cache:"no-store"}).then(r=>r.json()).then(set)
 useEffect(()=>{load().catch(()=>note("Could not read campaign settings."))},[])
 return <details style={{marginBlock:22,borderBlock:"1px solid var(--line)",paddingBlock:14}}>
 <summary>Fundraiser &amp; sponsorship</summary>
 <p>These files are public. Only publish a teaser brochure cleared for public release. Never upload donor receipts here. Save the QR and its matching UPI ID together. Donations also require private storage and the server opening switch.</p>
 {current&&<form onSubmit={async e=>{
  e.preventDefault()
  const form=e.currentTarget,data=new FormData(form)
  lock(true);note("")
  try{
   const body:Record<string,string|null>={upi:String(data.get("upi")).trim()}
   for(const k of keys){
    const file=data.get(k) as File
    if(data.has("remove-"+k)&&file.size)throw Error("Choose either remove or replace.")
    if(file.size>(k==="brochure"?10000000:5000000))throw Error("File exceeds the stated limit.")
    body[k]=data.has("remove-"+k)?"":file.size?await new Promise<string>((resolve,reject)=>{
      const reader=new FileReader()
      reader.onerror=()=>reject(Error("File read failed."))
      reader.onload=()=>resolve(String(reader.result).split(",")[1])
      reader.readAsDataURL(file)
    }):null
   }
   const res=await fetch("/__iris_campaign",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})
   note((await res.json()).message)
   if(res.ok){form.reset();await load()}
  }catch(err){note(err instanceof Error?err.message:"Save failed.")}
  finally{lock(false)}
 }}>
 <fieldset disabled={busy}>
 {keys.map(k=><div key={k} style={{minWidth:0}}><label>{names[k]}<input name={k} type="file" accept={k==="brochure"?"application/pdf":"image/png,image/jpeg,image/webp"}/></label>
 {current[k]&&<><a href={current[k]} target="_blank" rel="noopener">View current {k} ↗</a> <label><input name={"remove-"+k} type="checkbox" style={{display:"inline",width:"auto"}}/> Remove</label></>}</div>)}
 <label>UPI ID<input key={current.upi} name="upi" defaultValue={current.upi} maxLength={215}/></label>
 <button className="accent">Save campaign files</button>
 </fieldset></form>}
 <p role="status">{status}</p></details>
}
