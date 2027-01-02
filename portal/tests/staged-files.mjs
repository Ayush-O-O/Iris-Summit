import test from 'node:test'
import assert from 'node:assert/strict'
import {handle} from '../api/service.mjs'
import {DA, FIN, EB, DEL, day} from '../api/roles.mjs'
import {b2Bucket} from '../production/b2.mjs'
import {storage} from '../production/storage.mjs'

process.env.IRIS_WORKER_STAGE='1'
const origin=process.env.APP_ORIGIN='https://iris.invalid'
const env={B2_ENDPOINT:'s3.eu-central-003.backblazeb2.com',B2_PRIVATE_BUCKET:'iris-test',
  B2_KEY_ID:'test-id',B2_APPLICATION_KEY:'dummy'}
const image='RIFF1234WEBPsample', pdf='%PDF-paper'
function fixture(){
 const event={kind:'Event',id:'p',name:'Prism',fee:10000,status:'Event active',start:day(),end:day()}
 const rows=[event,{kind:'Committee',id:'c',name:'Council',seats:10,e:'p'},
   {kind:'Board',id:'b',user:'chair',committee:'c',position:'Chair',e:'p'},
   {kind:'Registration',id:'r',user:'owner',name:'owner',status:'Approved',committee:'c',portfolio:'A',e:'p',amount:10000}]
 for(const [id,role] of Object.entries({owner:DEL,other:DEL,chair:EB,unassigned:EB,finance:FIN,desk:DA})){
  rows.push({kind:'User',name:id,email:id+'@example.invalid',identity:id,id,status:'Active'},
    {kind:'Member',id:'m'+id,user:id,roles:[role],status:'Active',e:'p'})
 }
 const objects=new Map()
 let reads=0
 const store=storage({},b2Bucket(env,async req=>{
   const path=new URL(req.url).pathname
   assert.match(path,/^\/iris-test\/portal\/[a-f0-9-]+$/)
   if(req.method==='PUT') objects.set(path,await req.text())
   else reads++
   return new Response(objects.get(path))
 }))
 const tracked=[]
 store.lifecycle=async(op,key)=>{assert.equal(op,"track");tracked.push(key)}
 store.load=async()=>({rows:structuredClone(rows),rev:1})
 store.save=async(_,changes)=>{
  for(const row of changes){
   const i=rows.findIndex(r=>r.id===row.id)
   if(i<0)rows.push(row)
   else rows[i]=row
  }
 }
 store.register=store.save
 const run=(subject,path,init)=>handle(new Request(origin+path,init),store,{subject,email:subject+'@example.invalid'})
 async function upload(id,key,values,bytes){
  const body=new FormData()
  body.set('key',key)
  body.set('rev','1')
  body.set('values',JSON.stringify(values))
  body.set('file',new File([bytes],'file'))
  await run(id,'/api/portal?event=p',{method:'POST',headers:{origin,'x-iris':'portal'},body})
  return rows.findLast(r=>r.file)?.file.key
 }
 const get=(id,key)=>run(id,'/api/file?event=p&key='+key)
 async function denied(id,key){
  const before=reads
  await assert.rejects(get(id,key),e=>e.status===403)
  assert.equal(reads,before)
 }
 return {rows,event,objects,upload,get,denied,tracked}
}
test('profile images stay private and cannot be replaced with a PDF',async()=>{
 const {tracked,upload,get,denied,objects}=fixture()
 await assert.rejects(upload('owner','profile',{name:'Owner'},pdf),/image/)
 assert.equal(objects.size,0)
 const key=await upload('owner','profile',{name:'Owner'},image)
 assert.deepEqual(tracked,[key])
 const res=await get('owner',key)
 assert.match(res.headers.get('cache-control'),/private.*no-store/)
 assert.equal(await res.text(),image)
 await denied('other',key)
 await denied('finance',key)
})
test('paper requires approval, active dates and assignment. Revocation stops reads',async()=>{
 const {tracked,upload,get,denied,event,rows}=fixture()
 const paper={title:'Report',type:'Position paper'}
 await assert.rejects(upload('other','paper',paper,pdf))
 await assert.rejects(upload('owner','paper',paper,image),/PDF/)
 const key=await upload('owner','paper',paper,pdf)
 assert.deepEqual(tracked,[])
 assert.equal(await (await get('chair',key)).text(),pdf)
 await denied('other',key)
 await denied('unassigned',key)
 rows.splice(rows.findIndex(r=>r.kind==='Board'),1)
 await denied('chair',key)
 event.status='Event finished'
 await assert.rejects(upload('owner','paper',paper,pdf))
})
test('payment correction after closing, owner and Finance only, new registration stays closed',async()=>{
 const {tracked,upload,get,denied,event,rows}=fixture()
 rows.find(r=>r.id==='r').status='Correction'
 const payment={amount:'100',tx:'ref123'}
 const key=await upload('owner','fix',payment,image)
 assert.deepEqual(tracked,[])
 for(const id of ['owner','finance'])assert.equal(await (await get(id,key)).text(),image)
 for(const id of ['desk','other','chair'])await denied(id,key)
 event.status='Registrations open'
 await assert.rejects(upload('other','register',payment,image),/closed/)
})
test('private uploads fail before contacting a shared bucket or using shared credentials',async()=>{
 let calls=0
 for(const bad of [{B2_PUBLIC_BUCKET:'iris-test'},{B2_PUBLIC_KEY_ID:'test-id'},{B2_PUBLIC_APPLICATION_KEY:'dummy'}]){
  await assert.rejects(b2Bucket({...env,...bad},()=>calls++).put('k',image),/separate/)
 }
 assert.equal(calls,0)
})
test('paper replacements keep both versions and block a suspended chair',async()=>{
 const {upload,get,denied,rows}=fixture()
 const fields={title:'Position',type:'Position paper'}
 const first=await upload('owner','paper',fields,pdf)
 const second=await upload('owner','paper',fields,pdf+' revised')
 assert.notEqual(first,second)
 assert.equal(await (await get('chair',first)).text(),pdf)
 assert.equal(await (await get('owner',second)).text(),pdf+' revised')
 rows.find(r=>r.id==='mchair').status='Suspended'
 await denied('chair',first)
 await denied('chair',second)
})
test('correction replaces the active link without deleting the prior proof',async()=>{
 const {upload,denied,rows,objects}=fixture()
 const record=rows.find(r=>r.id==='r')
 record.status='Correction'
 const first=await upload('owner','fix',{amount:'100',tx:'ref1'},image)
 rows.find(r=>r.id==='r').status='Correction'
 const next=await upload('owner','fix',{amount:'100',tx:'ref2'},image+' revised')
 assert.notEqual(first,next)
 assert.equal(objects.size,2)
 await denied('owner',first)
 await denied('other',next)
})

test('production registration POST honors publication and staging stays locked',async()=>{
 const {upload,event,rows,objects}=fixture()
 event.status='Registrations open'
 rows.push({kind:'PaymentSetup',e:event.id,enabled:true,upi:'demo@fixture',payee:'Sample',file:{key:'sample'}})
 const submit=()=>upload('other','register',{school:'School',phone:'123',preferences:'A',amount:'100',tx:'ref123'},image)
 event.registrationPublished=true
 await assert.rejects(submit(),/closed/)
 event.registrationPublished=false
 process.env.IRIS_EVENT_REGISTRATION='1'
 try {
  await assert.rejects(submit(),/closed/)
  assert.equal(objects.size,0)
  event.registrationPublished=true
  await submit()
  assert.equal(objects.size,1)
  assert(rows.some(r=>r.kind==='Registration' && r.user==='other'))
 } finally {delete process.env.IRIS_EVENT_REGISTRATION}
})

test('partner banners upload and replace through Worker storage, with published-only visitor and delegate reads',async()=>{
 const {rows,upload,get,denied,objects}=fixture()
 rows.push({id:'brand',e:'p',kind:'Sponsorship',status:'Approved',name:'Partner'})
 rows.find(x=>x.id==='mdesk').roles=['Sponsorship']
 rows.splice(rows.findIndex(x=>x.id==='mother'),1)
 const fields={sponsor:'brand',title:'Partner banner',details:'Welcome',order:'1'}
 await assert.rejects(upload('owner','promo',fields,image))
 await assert.rejects(upload('desk','promo',fields,pdf),/image/)
 assert.equal(objects.size,0)
 const key=await upload('desk','promo',fields,image)
 const banner=rows.find(x=>x.kind==='Promotion')
 await denied('owner',key)
 await denied('other',key)
 banner.status='Published'
 for(const viewer of ['owner','other']) assert.equal(await (await get(viewer,key)).text(),image)
 const next=await upload('desk','art:'+banner.id,fields,image+' new')
 await denied('other',key)
 assert.equal(await (await get('other',next)).text(),image+' new')
 rows.find(x=>x.id===banner.id).status='Hidden'
 await denied('owner',next)
 await denied('other',next)
})
