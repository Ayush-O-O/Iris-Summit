import {media,putMedia} from '../portal/production/media.mjs'

// Only immutable, bundled portraits can be imported. Never accept a source URL.
const files = ["advisor1.webp","delaff.webp","dg1.webp","dg2.webp","e5498a48-0a7a-4f2b-abd9-edf96f9ec967.webp","finance.webp","founder.webp","hos.webp","log.webp","marketing.webp","opps.webp","pr1.webp","pr2.webp","president.webp","vp.webp"]
let running, retryAfter=0
export function migratePortraits(env,store,ctx){
  if(!ctx || Date.now()<retryAfter || !env.B2_PUBLIC_BUCKET)return
  if(!running){
    retryAfter=Date.now()+300000
    running=copy(env,store).catch(()=>console.error('Team portrait import incomplete')).finally(()=>{running=null})
    ctx.waitUntil(running)
  }
}
async function copy(env,store){
  const queue=files.slice()
  const paths={}
  async function next(){
    while(queue.length){
      const name=queue.pop()
      const path='/team/photos/'+name
      const source=await env.ASSETS.fetch(new Request(env.APP_ORIGIN+path))
      if(!source.ok || !source.headers.get('content-type')?.startsWith('image/webp'))throw Error()
      const blob=await source.blob()
      const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
      const hash=await digest(await blob.arrayBuffer())
      const key='portrait-'+hash+'.webp'
      const url='/media/'+key
      const read=()=>media(new Request(env.APP_ORIGIN+url),env,null,null)
      let remote=await read()
      if(remote.status===404){
        await putMedia(env,key,blob)
        remote=await read()
      }
      if(!remote.ok || await digest(await remote.arrayBuffer())!==hash)throw Error()
      paths[path]=url
    }
  }
  await Promise.all([next(),next(),next()])
  await store.importPortraits(paths)
}
