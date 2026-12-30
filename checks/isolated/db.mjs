import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema realtime; create schema auth;
create table realtime.messages(extension text);
alter table realtime.messages enable row level security;
grant usage on schema realtime to authenticated,anon;
grant select,insert on realtime.messages to authenticated,anon;
insert into realtime.messages values ('broadcast'),('presence');
create table realtime.events(payload jsonb, name text, topic text, private boolean);
create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
 insert into realtime.events values ($1,$2,$3,$4)
$$;
create function realtime.topic() returns text language sql as $$select current_setting('test.topic')$$;
create function auth.jwt() returns jsonb language sql as $$select current_setting('test.jwt')::jsonb$$;`)
for(const name of ['portal','scope','realtime'])await db.exec(readFileSync(new URL('../../portal/production/'+name+'.sql',import.meta.url),'utf8'))
const fixture=[
 {id:'u',kind:'User',identity:'a',status:'Active'},
 {id:'m',kind:'Member',e:'p',user:'u',roles:['Founder'],status:'Active'},
 {id:'p',kind:'Event',status:'Draft'}, {id:'q',kind:'Event',status:'Draft'},
 {id:'r',kind:'Registration',e:'p',file:{key:'receipt'}},
 {id:'photo',kind:'PublicAsset',e:'p',objectKey:'portrait.webp'},
 {id:'cert',kind:'Document',e:'p',artwork:{key:'retired-art'}},
 {id:'private',e:'q',kind:'Expense'}, {id:'log',e:'p',kind:'Audit'}]
const query=async(d,sql,args=[])=>(await d.query('select '+sql+' as result',args)).rows[0].result
assert(await query(db,'iris_v4_commit(0,$1)',[JSON.stringify(fixture)]))
assert.equal(await query(db,'iris_v4_revision()'),1)
assert.equal(await query(db,"iris_v4_commit(0,'[]')"),false)
const scope=await query(db,"iris_v4_scope('a','a@example.invalid',null)")
assert(scope.rows.some(r=>r.id==='r'))
assert(!scope.rows.some(r=>r.id==='private'))
assert.deepEqual((await db.query('select * from realtime.events')).rows,
 [{payload:{},name:'refresh',topic:'iris:event:p',private:true}])
const messages=async()=> (await db.query('select extension from realtime.messages')).rows.map(r=>r.extension)
await db.exec(`set test.jwt='{"sub":"a"}';set test.topic='iris:event:p';set role authenticated`)
assert(await query(db,'iris_can_listen()'))
assert.deepEqual(await messages(),['broadcast'])
await assert.rejects(db.exec("insert into realtime.messages values ('broadcast')"),/row-level security/)
await db.exec("set test.topic='iris:event:q'")
assert.deepEqual(await messages(),[])
assert.equal(await query(db,'iris_can_listen()'),false)
await db.exec("reset role")
await db.exec("set test.topic='iris:event:p';set role anon")
assert.deepEqual(await messages(),[])
await db.exec(`reset role; set test.jwt='{"sub":"other"}'; set role authenticated`)
assert.deepEqual(await messages(),[])
await db.exec(`reset role; set test.jwt='{"sub":"a"}'`)
assert(await query(db,'iris_v4_commit(1,$1)',[JSON.stringify([{...fixture[1],status:'Suspended'}])]))
await db.exec("set role authenticated")
assert.deepEqual(await messages(),[])
await db.exec("reset role")
const archive=await db.dumpDataDir('gzip')
const copy=new PGlite({loadDataDir:archive})
assert.deepEqual(await query(copy,'iris_v4_snapshot()'),await query(db,'iris_v4_snapshot()'))
const refs=readFileSync(new URL('../../ops/refs.sql',import.meta.url),'utf8')
assert.deepEqual((await copy.query(refs)).rows.map(row=>Object.values(row)[0]).sort(),
 ['assets/portrait.webp','objects/receipt','objects/retired-art'])
await copy.close();await db.close()
console.log('PASS scope, revision, private broadcast RLS, membership revocation, synthetic DB restore')
