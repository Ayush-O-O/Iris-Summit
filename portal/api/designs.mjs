export const titles = {
  'CA appointment': 'Letter of Appointment',
  'CA completion': 'Certificate of Completion',
  'EB appointment': 'Letter of Appointment',
  'OC appointment': 'Letter of Appointment',
  'Delegate participation': 'Certificate of Participation',
}
export const wording = {
  'CA appointment': 'On behalf of IRIS Summit, we are pleased to appoint you as a Campus Ambassador for {event}. You will represent IRIS on your campus, introduce students to the conference and guide prospective delegates through registration.\n\nPlease keep the CA team informed of your outreach and bring any questions from your campus to us. We look forward to working with you.',
  'EB appointment': 'We are pleased to appoint you to the Executive Board of {event}. You will guide committee proceedings, support delegates in their research and uphold fair and respectful debate.\n\nThank you for helping us create a welcoming committee for every delegate.',
  'OC appointment': 'We are pleased to appoint you to the Organising Committee of {event}. Your assigned positions are {roles}.\n\nThank you for working with the Secretariat to prepare the conference and support our delegates.',
  'CA completion': 'has completed their term as Campus Ambassador for {event}. We recognise their contribution to campus outreach and delegate support.',
  'Delegate participation': 'participated as a delegate in {event}. We recognise their contribution to the deliberations of the conference.',
}
export function layoutFor(type) {
  const wide = type === 'CA completion' || type === 'Delegate participation'
  // Positions are percentages of the original artwork, sizes are relative to its width.
  return {
    name: [50,wide?39:31,wide?4.6:5],
    body: [50,wide?52:49,wide?2.1:2.45],
    founder: [28,wide?78:80,22],
    president: [72,wide?78:80,22],
    date: [26,93,1.55],
    reference: [74,93,1.55],
  }
}
export function validateLayout(raw,type) {
  let obj
  try {obj=JSON.parse(raw)} catch {return null}
  const out=layoutFor(type)
  for(const k of Object.keys(out)){
    const a=obj?.[k]
    if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))return null
    const [x,y,size]=a
    if(x<0||x>100||y<0||y>100||size<0||size>(['founder','president'].includes(k)?40:9))return null
    out[k]=a
  }
  return out.name[2]>0 ? out : null
}
