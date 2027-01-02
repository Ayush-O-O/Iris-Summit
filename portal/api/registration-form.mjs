// Shared by the Secretariat preview and the server's action definitions.
export const kinds = {
  text:'Short answer', textarea:'Paragraph', select:'Dropdown',
  radio:'Multiple choice', multi:'Checkboxes', consent:'Consent'
}
export const optionLimit = 1000
export const choices = ['select','radio','multi']
export function questions(event) {
  return event.registrationForm ?? [
    {label:'Committee and portfolio preferences',type:'textarea',required:true},
    ...(event.question ? [{label:event.question,type:'text',required:true}] : [])
  ]
}
export function parseQuestions(raw) {
  const invalid = message => { throw Object.assign(new Error(message),{status:400}) }
  let list
  try { list=JSON.parse(raw) } catch { invalid('Invalid form. Reload and try again.') }
  if (!Array.isArray(list) || list.length>25) invalid('Use up to 25 questions.')
  return list.map((q,i)=>{
    const label=typeof q?.label==='string' && q.label.trim()
    if (!label || label.length>500 || typeof q.type!=='string' ||
        !Object.hasOwn(kinds,q.type) || typeof q.required!=='boolean')
      invalid('Check the label and type of question '+(i+1)+'.')
    const item={label,type:q.type,required:q.required}
    if (choices.includes(q.type)) {
      const opts=q.options
      const prefix='Question '+(i+1)
      if (!Array.isArray(opts) || !opts.length || opts.length>60)
        invalid(prefix+' needs 1–60 options.')
      const seen=new Map()
      item.options=opts.map((o,j)=>{
        const line=prefix+', option '+(j+1)
        if (typeof o!=='string' || !o.trim()) invalid(line+' is empty.')
        const value=o.trim(), key=value.toLowerCase()
        if (value.length>optionLimit)
          invalid(line+' has '+value.length+' characters. The limit is '+optionLimit+'.')
        if (seen.has(key)) invalid(line+' repeats option '+seen.get(key)+'. Use distinct options.')
        seen.set(key,j+1)
        return value
      })
    }
    return item
  })
}
export function questionFields(list) {
  return list.map(({label,required,type,options},i)=>({
    key:'question'+i,label,optional:!required,value:type==='multi'?[]:'',
    type:type==='select'?options:type==='multi'?{multi:options}:
      type==='radio'?{radio:options}:type==='consent'?{consent:true}:type
  }))
}
