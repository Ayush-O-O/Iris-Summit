import test from 'node:test'
import assert from 'node:assert/strict'
import {workspace} from '../api/portal.mjs'
import {layoutFor} from '../api/designs.mjs'
import {roles,CA,CH,DEL,DA,EB,BH,secret} from '../api/roles.mjs'
import {handle} from '../api/service.mjs'

function fixture(){
  const rows=[{kind:'Event',id:'e',name:'IRIS Prism',status:'Event finished'}]
  for (const role of roles){
    rows.push({kind:'User',id:role,name:'Member '+role,email:role+'@example.invalid',identity:role,status:'Active'},
      {kind:'Member',id:'m'+role,e:'e',user:role,roles:[role],status:'Active'})
  }
  return {rows,as:role=>workspace(rows,role)}
}
const type='CA appointment'
const input={type,layout:JSON.stringify(layoutFor(type)),body:'Dear {name}, welcome to {event}.'}
const file={name:'stationery.png',size:300,type:'image/png',key:'one'}

test('all roles have the intended document actions and no cross-role template edits',()=>{
  const {as}=fixture()
  for(const role of roles){
    const w=as(role)
    const keys=w.view.pages.Documents.buttons.map(b=>b.key)
    assert.equal(keys.includes('design'),role==='Founder')
    if(role!=='Founder')assert.throws(()=>w.apply('design',input,file))
    const types=role===CH?[type,'CA completion']:role===DA?['Delegate participation']:
      role===BH?['EB appointment']:secret.includes(role)?['OC appointment','Letter of recommendation','Official letter']:[]
    assert.deepEqual(keys.filter(k=>k.startsWith('issue:')),types.map(t=>'issue:'+t))
  }
})
test('issued artwork and wording survive replacement and stay scoped to authorized viewers',()=>{
  const {as,rows}=fixture()
  assert.throws(()=>as('Founder').apply('design',{...input,layout:'{}'},file))
  assert.throws(()=>as('Founder').apply('design',input,{...file,type:'application/pdf'}))
  as('Founder').apply('design',input,file)
  assert.throws(()=>as(CH).apply('issue:'+type,{user:EB}))
  as(CH).apply('issue:'+type,{user:CA,body:'unapproved',sign:'someone'})
  assert.throws(()=>as(CH).apply('issue:'+type,{user:CA}))
  as('Founder').apply('design',{...input,body:'New template'},{...file,key:'two'})
  const doc=as(CA).view.pages.Documents.rows[0]
  assert.equal(doc.details.Text,'Dear Member Campus Ambassador, welcome to IRIS Prism.')
  assert.equal(doc.design.artwork.key,'one')
  assert(as(CA).files.has('one'))
  assert(!as(CA).files.has('two'))
  assert(!as(DEL).files.has('one'))
  assert(!as(DEL).view.pages.Documents.rows.length)
  assert(as(CH).files.has('one'))
  rows.find(r=>r.id==='m'+CA).status='Revoked'
  assert.throws(()=>as(CA).apply('design',input,file))
  assert(!as(CA).files.has('one'))
})
test('document upload commits the generated private key and authorized download returns those bytes',async()=>{
  const {rows}=fixture()
  const objects=new Map()
  const store={load:async()=>({rows:structuredClone(rows),rev:1}),
    put:async(key,f)=>objects.set(key,f),get:async key=>objects.get(key),
    save:async(rev,changes)=>{assert.equal(rev,1);rows.push(...changes)}}
  const origin='https://iris.invalid'
  const body=new FormData()
  body.set('rev','1');body.set('values',JSON.stringify(input));body.set('key','design')
  body.set('file',new File([new Uint8Array([137,80,78,71,13,10,26,10])],'art.png'))
  const id=role=>({subject:role,email:role+'@example.invalid'})
  const result=await handle(new Request(origin+'/api/portal',{method:'POST',body,headers:{origin,'x-iris':'portal'}}),store,id('Founder'))
  assert.equal(result.status,200)
  const key=rows.find(r=>r.kind==='DocumentDesign').file.key
  assert(objects.has(key))
  const request=new Request(origin+'/api/file?key='+key)
  await assert.rejects(handle(request,store,id(DEL)),err=>err.status===403)
  const asset=await handle(request,store,id('Founder'))
  assert.equal(asset.headers.get('content-type'),'image/png')
  assert.equal((await asset.arrayBuffer()).byteLength,8)
})

test('activation uses the invitation name for later documents', async()=>{
  const {connect}=await import('../api/service.mjs')
  const {rows,as}=fixture()
  const email='new-member@example.invalid'
  as('Founder').apply('invite',{email,name:'Sample Recipient',roles:[CA]})
  const {me}=connect(rows,{email,subject:'verified-user'})
  assert.equal(me.name,'Sample Recipient')
})
