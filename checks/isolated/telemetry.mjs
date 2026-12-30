import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
try{
 await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema realtime;
 create table realtime.messages (inserted_at timestamptz,private boolean,event text,topic text);
 grant usage on schema realtime to service_role;
 grant select on realtime.messages to service_role;
 insert into realtime.messages values(now(),true,'refresh','iris:event:a'),(now(),true,'refresh','iris:event:b');`)
 for(const name of ['portal','telemetry'])await db.exec(readFileSync(new URL('../../portal/production/'+name+'.sql',import.meta.url),'utf8'))
 const tech='Technical & Digital Operations'
 const fixture=[
  {kind:'Event',id:'a'}, {kind:'Event',id:'b'},
  {kind:'User',id:'u',identity:'user',status:'Active',file:{key:'photo',size:120}},
  {kind:'Member',id:'m',user:'u',e:'a',roles:[tech],status:'Active'},
  {kind:'Member',id:'n',user:'u',e:'b',roles:['Delegate'],status:'Active'},
  {kind:'DocumentDesign',id:'d',e:'a',file:{key:'design',size:80}},
  {kind:'Document',id:'doc',e:'a',artwork:{key:'design',size:80}},
  {kind:'PublicAsset',id:'pic',e:'a',objectKey:'approved.jpg'},
  {kind:'Paper',id:'q',e:'b',status:'Submitted',file:{key:'hidden',size:20}},
 ]
 await db.query('select iris_v4_commit(0,$1)',[JSON.stringify(fixture)])
 const get=async(event='a')=>(await db.query("select iris_v4_telemetry('user',$1) as data",[event])).rows[0].data
 for(const r of ['anon','authenticated']){
  await db.exec('set role '+r)
  await assert.rejects(get(),/permission denied/)
  await db.exec('reset role')
 }
 await db.exec('set role service_role')
 const data=await get()
 assert.equal(data.privateCount,2)
 assert.equal(data.privateBytes,200)
 assert.equal(data.assets,1)
 assert.equal(data.signals,1)
 assert.equal(data.papers,0)
 assert.equal(data.linked,1)
 assert.equal(await get('b'),null)
 await db.query('select iris_v4_commit(1,$1)',[JSON.stringify([{...fixture[3],status:'Suspended'}])])
 assert.equal(await get(),null)
 console.log('PASS telemetry role isolation, deduplication, event and suspension checks')
}finally{await db.close()}
