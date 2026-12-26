export const networks={
 whatsapp:{name:"WhatsApp",hosts:["wa.me","whatsapp.com"],icon:<><path d="M4 17a9.5 9.5 0 1 1 3 3l-5 1.5z"/><path fill="currentColor" stroke="none" d="M8.3 6.5c-1.3 0-2.1 1.6-2 2.8.3 3.6 5.6 8.8 9.3 8 1.5-.3 2.3-1.5 2.1-2.7l-3.2-1.5-1.4 1.5c-1.6-.6-3.1-2.1-3.8-3.7l1.1-1.4-1.3-3z"/></>},
 instagram:{name:"Instagram",hosts:["instagram.com"],icon:<><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="17.7" cy="6.5" r=".65"/></>},
 linkedin:{name:"LinkedIn",hosts:["linkedin.com"],icon:<g fill="currentColor" stroke="none"><circle cx="4.5" cy="4.5" r="2.3"/><path d="M2.5 8h4v13h-4zM9 8h3.8v1.8C15 6 22 6.7 22 13.1V21h-4v-7c0-3.9-5-3.9-5 0v7H9z"/></g>},
 x:{name:"X",hosts:["x.com","twitter.com"],icon:<path d="M3 3h5.3L21 21h-5.3zM3 21l7.6-8.3M13.5 10L20 3"/>},
 pinterest:{name:"Pinterest",hosts:["pinterest.com","pinterest.in","pin.it"],icon:<><circle cx="12" cy="12" r="10"/><path d="M9 21l2.6-11c.4-1.5 1.9-1.1 1.5.4l-1 3c-.9 3.9 5.6 3.3 5.6-2.9C17.7 3 5 4.4 6.7 12.6l.6 1"/></>}
}
export type Network=keyof typeof networks
export type Links=Partial<Record<Network,string>>
export const keys=Object.keys(networks) as Network[]
export const label=(key:Network)=>networks[key].name
export function socialUrl(key:Network,value?:string){
 if(typeof value!=="string"||!value.trim())return
 try{
  const url=new URL(value.trim())
  if(url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&url.pathname!=="/"&&
    networks[key].hosts.some(h=>url.hostname===h||url.hostname.endsWith("."+h)))return url.href
 }catch{}
}
export function Social({links,name}:{links?:Links;name:string}){
 const items=keys.map(key=>{
  const url=socialUrl(key,links?.[key])
  return url&&<a key={key} href={url} aria-label={name+" on "+label(key)} title={label(key)} target="_blank" rel="noopener noreferrer">
   <svg viewBox="0 0 24 24" aria-hidden="true">{networks[key].icon}</svg></a>
 }).filter(Boolean)
 return items.length?<div className="iris-social">{items}</div>:null
}
