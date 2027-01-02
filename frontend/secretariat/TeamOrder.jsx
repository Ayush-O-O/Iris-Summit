import React, {useState} from 'react'

function SortList({items, label, change, render, name}) {
  const [drag, setDrag] = useState(null)
  const [target, setTarget] = useState(null)
  function move(from, to) {
    if (from == null || from === to || to < 0 || to >= items.length) return
    const next = [...items]
    next.splice(to, 0, ...next.splice(from, 1))
    change(next)
  }
  function end() {
    setDrag(null)
    setTarget(null)
  }
  return <ol aria-label={label} className="order-list">
    {items.map((id,i) => <li key={id} draggable={items.length > 1}
      className={target===i ? (drag<i?'drop-after':'drop-before') : ''}
      onDragStart={e=>{
        e.dataTransfer.effectAllowed='move'
        e.dataTransfer.setData('text/plain',name(id))
        setDrag(i)
      }}
      onDragOver={e=>{
        if (drag===null) return
        e.preventDefault()
        setTarget(i)
      }}
      onDragEnd={end}
      onDrop={e=>{e.preventDefault(); move(drag,i); end()}}>
      <span aria-hidden="true">⠿</span>
      <div>{render(id)}</div>
      {[-1,1].map(step=><button type="button" key={step} className="outline"
        aria-label={'Move '+name(id)+(step<0?' up':' down')}
        disabled={i+step<0 || i+step>=items.length}
        onClick={()=>move(i,i+step)}>{step<0?'↑':'↓'}</button>)}
    </li>)}
  </ol>
}

export default function TeamOrder({directory,profiles}) {
  const [sections,setSections]=useState(directory.sections)
  const [members,setMembers]=useState(directory.members)
  const [group,select]=useState(sections[0])
  const labels=Object.fromEntries(directory.groups)
  const title=i=>profiles[i].title
  return <div className="team-order">
    <input type="hidden" name="order" value={JSON.stringify({sections,members})}/>
    <p>Drag rows or use the arrows. Saving updates both public pages. Hidden profiles stay hidden.</p>
    <strong>Teams page sections</strong>
    <SortList items={sections} label="Section order" change={setSections}
      name={id=>labels[id]} render={id=>labels[id]}/>
    <label>Members
      <select value={group} onChange={e=>select(e.target.value)}>
        {[...sections,'ca'].map(id=><option key={id} value={id}>{labels[id]} ({members[id].length})</option>)}
      </select>
    </label>
    {group==='ca' && <p>These profiles appear on the Campus Ambassadors page.</p>}
    {!members[group].length && <p>No profiles in this section yet.</p>}
    <SortList key={group} items={members[group]} label="Member order" name={title}
      change={next=>setMembers({...members,[group]:next})}
      render={i=><><strong>{title(i)}</strong><small>{profiles[i].meta.split(' · ').slice(1).join(' · ')}
        {profiles[i].status==='Hidden'?' · Hidden':''}</small></>}/>
  </div>
}
