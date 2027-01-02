import {useState,useEffect} from 'react'
import {Portrait} from './Directory'

const roster=(typeof window==='undefined'?[]:window.IRIS_TEAM||[]).filter(m=>m.group==='ca'&&m.name?.trim())
if(!roster.some(m=>m.sectionRank!=null)) roster.sort((a,b)=>a.name!.localeCompare(b.name!,'en',{sensitivity:'base',numeric:true}))
const size=12
export function Ambassadors(){
 const [ready,setReady]=useState(false)
 useEffect(()=>setReady(true),[])
 const [query,search]=useState('')
 const [page,turn]=useState(0)
 const matches=roster.filter(m=>m.name!.toLowerCase().includes(query.trim().toLowerCase()))
 const pages=Math.ceil(matches.length/size)
 const start=page*size
 if(!ready)return null
 return <section className="ca-directory" id="ambassadors" aria-labelledby="ca-heading">
  <div className="rail">04　/　Campus network <span className="rule"/></div>
  <div className="ca-inner">
   <div className="ca-heading">
    <h2 id="ca-heading">Meet our <i>ambassadors.</i></h2>
    {roster.length>0&&<input type="search" aria-label="Search ambassadors by name" placeholder="Search by name" value={query} onChange={e=>{search(e.target.value);turn(0)}}/>}
   </div>
   {roster.length===0?<p>Our first campus ambassadors will be announced here.</p>:<>
    <div className="ca-paging">
     <small aria-live="polite">{matches.length?start+1+" – "+Math.min(start+size,matches.length)+" of "+matches.length:"No matching ambassadors"}</small>
     {pages>1&&<div role="group" aria-label="Ambassador pages">
      <button aria-label="Previous page" disabled={!page} onClick={()=>turn(page-1)}>←</button>
      {Array.from({length:pages},(_,n)=><button key={n} aria-label={'Page '+(n+1)} aria-current={page===n?'page':undefined} onClick={()=>turn(n)}>{n+1}</button>)}
      <button aria-label="Next page" disabled={page===pages-1} onClick={()=>turn(page+1)}>→</button>
     </div>}
     {!matches.length&&<button onClick={()=>search('')}>Clear search</button>}
    </div>
    <ul className="ca-portraits">
     {matches.slice(start,start+size).map(m=><li key={roster.indexOf(m)}>
      <span className="ca-frame"><Portrait member={m}/></span>
      <h3>{m.name}</h3><small>Campus Ambassador</small>
     </li>)}
    </ul>
   </>}
  </div>
 </section>
}
