import test from 'node:test'
import assert from 'node:assert/strict'
import {live} from '../production/live.mjs'
import {watchEvent} from '../../frontend/secretariat/live.mjs'

const env={APP_ORIGIN:'https://iris.invalid',SUPABASE_URL:'https://db.invalid',SUPABASE_PUBLISHABLE_KEY:'public'}
const req=(id='prism')=>new Request(env.APP_ORIGIN+'/api/live?event='+id,{headers:{accept:'text/event-stream'}})
const auth={getSession:async()=>({data:{session:{user:{id:'u'},expires_at:Date.now()/1000+500,access_token:'sensitive'}}})}
class Socket extends EventTarget{
 constructor(url){super();this.url=url;Socket.last=this}
 send(frame){this.frame=JSON.parse(frame)}
 close(){this.closed=true}
 receive(event,payload,topic=this.frame.topic){
  this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({ref:'1',event,payload,topic})}))
 }
}
const read=async reader=>new TextDecoder().decode((await reader.read()).value)
test('only a private successful join emits empty signals and cancellation closes the upstream',async()=>{
 const response=await live(req(),env,auth,{subject:'u'},Socket)
 const reader=response.body.getReader()
 const ws=Socket.last
 assert(!ws.url.includes('sensitive'))
 ws.dispatchEvent(new Event('open'))
 assert.equal(ws.frame.topic,'realtime:iris:event:prism')
 assert.equal(ws.frame.payload.config.private,true)
 assert.equal(ws.frame.payload.access_token,'sensitive')
 ws.receive('broadcast',{event:'refresh'})
 ws.receive('phx_reply',{status:'ok'})
 assert.equal(await read(reader),'event: ready\ndata: {}\n\n')
 ws.receive('broadcast',{event:'refresh'},'realtime:iris:event:other')
 ws.receive('broadcast',{event:'refresh',payload:{name:'private'}})
 assert.equal(await read(reader),'event: refresh\ndata: {}\n\n')
 await reader.cancel()
 assert(ws.closed)
})
test('bad sessions, malformed event names and denied joins fail closed',async()=>{
 await assert.rejects(live(req(),env,auth,{subject:'other'},Socket),e=>e.status===401)
 await assert.rejects(live(req('a:b'),env,auth,{subject:'u'},Socket),e=>e.status===400)
 const response=await live(req(),env,auth,{subject:'u'},Socket)
 const ws=Socket.last
 ws.dispatchEvent(new Event('open'))
 ws.receive('phx_reply',{status:'error',response:'sensitive'})
 assert.equal(await response.text(),'')
 assert(ws.closed)
})
test('a burst triggers one refresh and switching away cancels pending work',async()=>{
 let count=0
 const stop=watchEvent('prism',()=>count++,Socket)
 const channel=Socket.last
 assert.equal(channel.url,'/api/live?event=prism')
 for(const name of ['ready','refresh','refresh'])channel.dispatchEvent(new Event(name))
 await new Promise(resolve=>setTimeout(resolve,350))
 assert.equal(count,1)
 channel.dispatchEvent(new Event('refresh'))
 stop()
 assert(channel.closed)
 await new Promise(resolve=>setTimeout(resolve,350))
 assert.equal(count,1)
})
