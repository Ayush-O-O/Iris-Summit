import {check, rupee} from './roles.mjs'

const editors = ['Founder','President','Vice President','Secretary-General','Director-General I','Director-General II']
const groups = [['secretariat','Secretariat'],['advisory','Advisory Board'],['usg','USGs'],['ca','Campus Ambassadors']]
const networks = {
  instagram:['instagram.com'], linkedin:['linkedin.com'], whatsapp:['wa.me','whatsapp.com'],
  x:['x.com','twitter.com'], pinterest:['pinterest.com','pinterest.in','pin.it']
}
export function seedProfiles(script) {
  const match = /^window\.IRIS_TEAM\s*=\s*(\[[\s\S]*\]);?$/.exec(script.trim())
  check(match,'Could not load the existing team.')
  return JSON.parse(match[1])
}
export const canEditTeam = role => editors.includes(role)
export function website({role,e,items,add,edit,page,row,act,F,O,file,seed}) {
  if(e !== 'prism' || !canEditTeam(role)) return
  function publish(upload,title) {
    const ext = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[upload.type]
    check(ext,'Choose a JPEG, PNG or WebP image.')
    const objectKey = upload.key + '.' + ext
    add('PublicAsset',{title, objectKey, size:upload.size})
    return '/media/' + objectKey
  }
  const p = page('Website team','Changes publish immediately on Teams or Campus Ambassadors. These listings do not create accounts or change permissions.')
  const directory = items('TeamDirectory')[0]
  const profiles = directory?.profiles ?? seed
  if(profiles) {
    const sections = directory?.sections ?? groups.slice(0,3).map(([id])=>id)
    function save(list, order=directory?.sections) {
      const data = order ? {sections:order, profiles:list.map(m=>({
        ...m, sectionRank:m.group==='ca'?order.length:order.indexOf(m.group)
      }))} : {profiles:list}
      if(directory) edit(directory,data)
      else add('TeamDirectory',data)
    }
    // Profile indices refer to the revision shown when the editor opened.
    const indices = profiles.map((_,i)=>i)
    const members = Object.fromEntries(groups.map(([id])=>[id,indices.filter(i=>profiles[i].group===id)]))
    if(!directory?.sections) members.ca.sort((a,b)=>
      profiles[a].name.localeCompare(profiles[b].name,'en',{sensitivity:'base',numeric:true}))
    act(p,'teamOrder','Reorder team',[F('order','Display order','textarea')],v=>{
      let draft
      try { draft=JSON.parse(v.order) } catch {}
      const permutation = (values,expected) => Array.isArray(values) &&
        values.length===expected.length && new Set(values).size===values.length &&
        values.every(value=>expected.includes(value))
      check(permutation(draft?.sections,sections),'Choose each team section once.')
      const list=[]
      for(const id of [...draft.sections,'ca']){
        const positions=draft.members?.[id]
        check(permutation(positions,members[id]),'Keep each profile in its section exactly once.')
        list.push(...positions.map(i=>profiles[i]))
      }
      check(list.length===profiles.length,'Review profiles with an unknown section.')
      save(list,draft.sections)
    })
    const reorder=p.buttons.find(b=>b.key==='teamOrder')
    if(reorder) reorder.directory={groups,sections,members}
    function form(target,m={},i=-1) {
      act(target,i<0?'teamAdd':'teamEdit:'+i,i<0?'Add profile':'Edit profile',[
        F('name','Full name','text',m.name), F('group','Section',groups,m.group||'secretariat'),
        F('role','Position','text',m.role), O('bio','Biography','textarea',m.bio),
        file('Public portrait · JPEG, PNG or WebP up to 5 MB',true,'image'),
        O('asset','Existing IRIS image link'),
        F('trim','Black borders',['Keep','Trim'],m.trimBlack?'Trim':'Keep'),
        ...Object.keys(networks).map(k=>O(k,k==='x'?'X link':k[0].toUpperCase()+k.slice(1)+' link','url',m.socials?.[k])),
        F('visibility','Visibility',['Published','Hidden'],m.hidden?'Hidden':'Published')
      ],v=>{
        const socials={}
        for(const [key,hosts] of Object.entries(networks)) if(v[key]){
          let url
          try {url=new URL(v[key])} catch {}
          check(url?.protocol==='https:' && !url.username && !url.password && !url.port && url.pathname!=='/' &&
            hosts.some(h=>url.hostname===h || url.hostname.endsWith('.'+h)), 'Check the '+key+' profile link.')
          socials[key]=url.href
        }
        check(!v.file || !v.asset,'Choose either a portrait or an existing link.')
        let image=m.image||''
        if(v.asset){
          const path=v.asset.replace(/^https:\/\/irissummit\.online\//,'/')
          check(/^\/media\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(path) &&
            items('PublicAsset').some(a=>'/media/'+a.objectKey===path),'Use an existing IRIS public image.')
          image=path
        }
        if(v.file)image=publish(v.file,'Team · '+v.name)
        const list=profiles.slice()
        list[i<0?list.length:i]={name:v.name,group:v.group,role:v.group==='ca'?'Campus Ambassador':v.role,
          image,...(v.group==='ca'?{}:{bio:v.bio,socials}),trimBlack:v.trim==='Trim',hidden:v.visibility==='Hidden'}
        save(list)
      })
    }
    function ambassador(target,m={},i=-1){
      act(target,i<0?'caAdd':'caEdit:'+i,i<0?'Add Campus Ambassador':'Edit Campus Ambassador',[
        F('name','Full name','text',m.name),
        file('Public portrait · JPEG, PNG or WebP up to 5 MB',!!m.image,'image'),
        F('visibility','Visibility',['Published','Hidden'],m.hidden?'Hidden':'Published')
      ],v=>{
        const list=profiles.slice()
        list[i<0?list.length:i]={name:v.name,group:'ca',role:'Campus Ambassador',
          image:v.file?publish(v.file,'Campus Ambassador · '+v.name):m.image,hidden:v.visibility==='Hidden'}
        save(list)
      })
    }
    form(p)
    ambassador(p)
    profiles.forEach((m,i)=>{
      const r=row(p,m.name||'To be announced',groups.find(([id])=>id===m.group)?.[1]+' · '+m.role,m.hidden?'Hidden':'Published')
      r.photo=m.image
      if(m.group==='ca')ambassador(r,m,i)
      else form(r,m,i)
      if(r.buttons.length)r.buttons[0].original=m.image
      if(m.image)act(r,'clearPhoto:'+i,'Remove portrait',[],()=>save(profiles.map((x,j)=>i===j?{...x,image:''}:x)),true)
      act(r,'toggleProfile:'+i,m.hidden?'Publish profile':'Hide profile',[],()=>save(profiles.map((x,j)=>i===j?{...x,hidden:!x.hidden}:x)),!m.hidden)
    })
  } else p.hint='Existing profiles unavailable. Reload before editing.'
  if(role!=='Founder')return
  const panel=page('Fundraiser settings','Separate from registration. Only verified donations count towards the public total.')
  const current=items('Campaign')[0]
  const update=v=>current?edit(current,v):add('Campaign',{open:false,...v})
  const info=row(panel,'Donation campaign',current?.goal?'Target '+rupee(current.goal):'No target',current?.open?'Open':'Closed',
    {Payee:current?.payee,UPI:current?.upi},current?.file,true)
  if(current?.poster) info.mediaPath=current.poster
  act(panel,'campaignPoster','Edit target and poster',[
    O('goal','Target (₹)','money',current?.goal?String(current.goal/100):''),
    file('Public poster · JPEG, PNG or WebP up to 5 MB',true,'image')
  ],v=>update({goal:v.goal||0,poster:v.file?publish(v.file,'Fundraiser poster'):current?.poster||''}))
  if(current?.poster)act(info,'clearPoster','Remove poster',[],()=>update({poster:''}),true)
  act(panel,'campaignQR','Set donation QR',[
    F('payee','Payee name','text',current?.payee),F('upi','Donation UPI ID','text',current?.upi),
    file('Static QR · saving closes donations',false,'image')
  ],v=>{
    check(/^[a-z0-9._-]{2,128}@[a-z0-9.-]{2,64}$/i.test(v.upi),'Check the UPI ID.')
    update({...v,open:false})
  })
  if(current?.open)act(panel,'closeCampaign','Close donations',[],()=>update({open:false}),true)
  else if(current?.file)act(panel,'openCampaign','Open donations',[F('confirm','Re-enter the verified donation UPI ID')],v=>{
    check(v.confirm===current.upi,'Check the donation UPI ID.')
    update({open:true})
  })
}
