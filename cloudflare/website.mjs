import {migratePortraits} from './portraits.mjs'
import {storage} from '../portal/production/storage.mjs'
import {b2Bucket} from '../portal/production/b2.mjs'
import {uploadInfo,json} from '../portal/api/service.mjs'
import {amount,day,uid} from '../portal/api/roles.mjs'
import {limit} from '../lib/security.ts'

export async function roster(req,env,ctx) {
  const people=await storage(env).website('team')
  if(people===null)return env.ASSETS.fetch(req)
  if(!Array.isArray(people))throw Error('Directory unavailable')
  if(people.some(m=>m.image?.startsWith('/team/photos/')))migratePortraits(env,storage(env),ctx)
  const visible=people.filter(m=>!m.hidden).map(({name,role,image,group,trimBlack,bio,socials})=>
    ({name,role,image,group,trimBlack,...(group==='ca'?{}:{bio,socials})}))
  return new Response(req.method==='HEAD'?null:'window.IRIS_TEAM = '+JSON.stringify(visible).replaceAll('<','\\u003c')+';',{
    headers:{'Content-Type':'application/javascript; charset=utf-8'}
  })
}

export async function contributions(req,env) {
  const bucket=b2Bucket(env),store=storage(env,bucket)
  const path=new URL(req.url).pathname
  if(req.method==='GET'){
    const campaign=await store.website('campaign')
    if(path==='/api/contributions/qr'){
      if(!campaign?.open)return json({error:'Closed'},404)
      const image=await bucket.get(campaign.qrKey)
      if(!image)return json({error:'QR unavailable'},404)
      return new Response(image.body,{headers:{'Content-Type':campaign.qrType}})
    }
    if(!campaign)return json({open:false})
    const {open,goal,poster,raised,upi,payee}=campaign
    return json({open,goal,poster,raised,...(open?{upi,payee,qr:'/api/contributions/qr'}:{})})
  }
  if(path!=='/api/contributions'||req.headers.get('origin')!==env.APP_ORIGIN)return json({error:'Invalid origin.'},403)
  const rev=await store.revision()
  if(!(await store.website('campaign'))?.open)return json({error:'Donations are closed.'},403)
  const length=Number(req.headers.get('content-length'))
  if(!(length>0 && length<4100000))return json({error:'Choose an image under 4 MB.'},413)
  try {await limit('gift',req.headers.get('cf-connecting-ip')||'shared',5,600)}
  catch {return json({error:'Please wait before trying again.'},429)}
  const data=await req.formData()
  const [name,email,sum,utr]=['name','email','amount','utr'].map(k=>String(data.get(k)||'').trim())
  const proof=data.get('proof')
  if(!name || name.length>100 || email.length>254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
    !/^[1-9]\d{0,7}(\.\d{1,2})?$/.test(sum) || !/^[a-z0-9]{8,35}$/i.test(utr) ||
    !proof?.size || proof.size>4000000)return json({error:'Check your contribution details and screenshot.'},422)
  const file=await uploadInfo(proof).catch(()=>null)
  if(!file?.type.startsWith('image/'))return json({error:'Select a JPEG, PNG or WebP screenshot.'},422)
  const id=uid(),at=Date.now()
  await store.put(file.key,proof)
  // Never reserve a ledger transaction ID on an unverified public claim.
  try {
    await store.save(rev,[{id,kind:'Fundraising',e:'prism',at,date:day(at),name,email,
      amount:amount(sum),reference:utr.toUpperCase(),file,status:'Pending'}])
  } catch(err) {
    console.warn('Donation upload reconciliation',file.key)
    return json({error:err.status===409?'The campaign changed. Refresh before resubmitting proof. Do not pay again.':'Could not confirm submission. Keep your proof and contact IRIS. Do not pay again.'},err.status===409?409:503)
  }
  return json({id})
}
