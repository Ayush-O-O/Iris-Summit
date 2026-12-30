import {handle} from '../../portal/api/service.mjs'
import assert from 'node:assert/strict'
const people=Array.from({length:800},(_,i)=>({kind:'User',id:'user'+i,identity:'s'+i,email:i+'@example.invalid',name:'Test '+i,status:'Active'}))
const rows=[{id:'p',kind:'Event',name:'Test',status:'Registrations open',fee:10000},...people]
const origin='https://iris.invalid',url=origin+'/api/portal'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
const db=new PGlite()
await db.exec('create role anon;create role authenticated;create role service_role bypassrls;')
for(const name of ['portal','scope'])await db.exec(readFileSync(new URL('../../portal/production/'+name+'.sql',import.meta.url),'utf8'))
const call=async(name,rev,changes)=>(await db.query('select iris_v4_'+name+'($1,$2) as ok',[rev,JSON.stringify(changes)])).rows[0].ok
assert(await call('commit',0,rows))
let rev=1
const batch=[]
const files=new Map()
const store={
 load:async()=>({rev,rows:structuredClone(rows)}),
 register:async(expected,changes)=>{
  batch.push(changes)
  assert(await call('register',expected,changes))
 },
 put:(key,file)=>files.set(key,file),
 save:async(expected,changes)=>{
  if(expected!==rev)throw Object.assign(Error('conflict'),{status:409})
  rev++;rows.push(...changes)
 }}
const identity=u=>({email:u.email,subject:u.identity})
const start=performance.now()
for(let i=0;i<800;i+=20){
 await Promise.all(people.slice(i,i+20).map(async u=>{
 const result=await (await handle(new Request(url),store,identity(u))).json()
 assert.equal(result.id,u.id)
 }))
}
console.log('800 authenticated handler reads in batches of 20, ms:',Math.round(performance.now()-start))
const statuses=[]
for(let i=0;i<800;i+=20)statuses.push(...await Promise.all(people.slice(i,i+20).map(async u=>{
 const body=new FormData()
 body.set('file',new File(['%PDF-fixture'],'test.pdf'))
 body.set('key','register');body.set('rev','1')
 body.set('values',JSON.stringify({school:'school',phone:'123',preferences:'first',amount:'100',tx:u.id}))
 try{return (await handle(new Request(url,{method:'POST',headers:{origin,'x-iris':'portal'},body}),store,identity(u))).status}
 catch(err){if(err.status!==409)throw err;return err.status}
})))
console.log('800 same-revision submissions in batches of 20',statuses.filter(s=>s===200).length,'accepted',statuses.filter(s=>s===409).length,'conflicts',files.size,'uploads')
assert(statuses.every(s=>s===200))
const duplicate=structuredClone(batch[0])
for(const r of duplicate)r.id=crypto.randomUUID()
duplicate.find(r=>r.kind==='Registration').tx='different'
assert.equal(await call('register',1,duplicate),false)
const scope=async()=> (await db.query("select iris_v4_scope('s1','1@example.invalid','p') as value")).rows[0].value
const state=await scope()
assert.equal(state.rev,801)
assert.equal(state.rows.filter(r=>r.kind==='Registration').length,800)
for(const r of state.rows.filter(r=>r.kind==='Registration'))assert(files.has(r.file.key))
assert(await call('commit',801,[]))
const other=duplicate.find(r=>r.kind==='Registration')
other.user=other.actor='another'
assert.equal(await call('register',1,duplicate),false)
console.log('PASS receipt links, duplicate rejection and stale revision after unrelated commit')
await db.close()
