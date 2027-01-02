// Shared by the Secretariat preview and the server's action definitions.
export const kinds = {
  text:'Short answer', textarea:'Paragraph', select:'Dropdown',
  radio:'Multiple choice', multi:'Checkboxes', consent:'Consent'
}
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
      if (!Array.isArray(opts) || !opts.length || opts.length>60 ||
          opts.some(o=>typeof o!=='string' || !o.trim() || o.length>120) ||
          new Set(opts.map(o=>o.trim().toLowerCase())).size!==opts.length)
        invalid('Question '+(i+1)+' needs 1–60 distinct options, up to 120 characters each.')
      item.options=opts.map(o=>o.trim())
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
