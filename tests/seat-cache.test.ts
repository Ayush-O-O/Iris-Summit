import test from 'node:test'
import assert from 'node:assert/strict'
import {cachedSeats} from '../lib/seat-cache'
const project='https://iris.invalid'
const rows=[{committee:'UNSC',filled:0},{committee:'UNW',filled:null}]
test('shared public projection is bounded, refreshes after expiry and excludes unexpected fields',async()=>{
 let loads=0, value:unknown
 const cache={get:async()=>value,set:async(key:string,v:unknown,opt:{ex:number})=>{
  assert.equal(key,'iris:prism:seats:v1:iris.invalid')
  assert.equal(opt.ex,10)
  value=v
 }}
 const read=()=>cachedSeats(cache,project,async()=>{loads++;return rows})
 for(let i=0;i<100;i++)assert.deepEqual(await read(),rows)
 assert.equal(loads,1)
 value={at:Date.now()-11000,rows}
 await read()
 value={at:Date.now(),rows:[{committee:'UNSC',filled:12,email:'private'}]}
 assert.deepEqual(await read(),rows)
 assert.equal(loads,3)
})
test('Redis timeout or outage cannot block the seat matrix and failed source reads are not cached',async()=>{
 let writes=0
 const down={get:async()=>{throw Error()},set:async()=>{writes++;throw Error()}}
 assert.deepEqual(await cachedSeats(down,project,async()=>rows),rows)
 await assert.rejects(cachedSeats(down,project,async()=>{throw Error('source')}),/source/)
 assert.equal(writes,1)
 assert.deepEqual(await cachedSeats({...down,get:()=>new Promise(()=>{})},project,async()=>rows),rows)
})

import {projectCounts} from '../lib/supabase'
test('Prism returns the five current committees and preserves unavailable counts',()=>{
 const counts=projectCounts([{committee:'UNW',filled:0},{committee:'Lok Sabha',filled:null},{committee:'IP',filled:14}])
 assert.deepEqual(counts.map(c=>c.committee),['UNSC','UNW','Lok Sabha','AIPPM','MARVEL'])
 assert.deepEqual(counts.map(c=>c.filled),[null,0,null,null,null])
})
