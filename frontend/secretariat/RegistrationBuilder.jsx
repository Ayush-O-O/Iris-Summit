import React,{useState} from 'react'
import {kinds,choices,questionFields,optionLimit} from '../../portal/api/registration-form.mjs'

let nextQuestion = 0
const draft = items => items.map(q=>({...q,id:++nextQuestion,lines:q.options?.join('\n') || ''}))
const card = {padding:14,border:'1px solid var(--line)',borderRadius:12,marginBottom:16}
export default function RegistrationBuilder({builder,Field}) {
  const {basics,tail,locked,sources}=builder
  const [items,set]=useState(()=>draft(builder.questions))
  const [source,pick]=useState('')
  const [preview,show]=useState(locked)
  const list=items.map(({label,type,required,lines})=>({
    label,type,required,...(choices.includes(type)?{options:lines.split('\n').map(x=>x.trim()).filter(Boolean)}:{})
  }))
  function move(i,j){
    const next=items.slice()
    next.splice(j,0,...next.splice(i,1))
    set(next)
  }
  return <>
    <input type="hidden" name="questions" value={JSON.stringify(list)}/>
    {locked ? <p>Preview only. Ask the Founder to pause registration before editing.</p> :
      <button type="button" className="outline" onClick={()=>show(!preview)}>{preview?'Back to editor':'Preview form'}</button>}
    {preview ? <fieldset disabled style={{marginTop:16}}>
      <legend>Delegate preview</legend>
      {[...basics,...questionFields(list),...tail].map(f=><Field key={f.key} f={f}/>)}
    </fieldset> : <>
      <p>Account details, institution, contact number, referral code and applicable payment fields are managed by the portal.</p>
      {sources.length>0 && <div style={card}>
        <label>Copy questions from
          <select value={source} onChange={e=>pick(e.target.value)}>
            <option value="">Choose an event…</option>
            {sources.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <button type="button" className="outline" disabled={!source} onClick={()=>{
          if(window.confirm('Replace the questions in this draft? Saved responses will stay unchanged.'))
            set(draft(sources.find(x=>x.id===source).questions))
        }}>Replace draft with copy</button>
      </div>}
      {items.map((q,i)=>{
        const update=patch=>set(items.map(x=>x===q?{...x,...patch}:x))
        return <div key={q.id} style={card}>
          <label>Question {i+1}
            <textarea rows={2} required maxLength={500} value={q.label} onChange={e=>update({label:e.target.value})}/>
          </label>
          <label>Answer type
            <select value={q.type} onChange={e=>update({type:e.target.value})}>
              {Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          {choices.includes(q.type) && <label>Options · one per line · up to {optionLimit} characters each
            <textarea required rows={4} value={q.lines} onChange={e=>update({lines:e.target.value})}/>
          </label>}
          <label className="check"><input type="checkbox" checked={q.required} onChange={e=>update({required:e.target.checked})}/> Required</label>
          <div className="actions">
            <button type="button" className="outline" disabled={!i} onClick={()=>move(i,i-1)}>Move up</button>
            <button type="button" className="outline" disabled={i===items.length-1} onClick={()=>move(i,i+1)}>Move down</button>
            <button type="button" className="danger" onClick={()=>set(items.filter(x=>x!==q))}>Remove</button>
          </div>
        </div>
      })}
      <button type="button" className="outline" disabled={items.length>=25} onClick={()=>set([...items,...draft([{type:'text',label:'',required:true}])])}>Add question</button>
    </>}
    <p>Saving changes only this event. It keeps previous responses and leaves registration closed.</p>
  </>
}
