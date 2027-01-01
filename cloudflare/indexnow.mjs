import {pages,publicOrigin} from './public-pages.mjs'

// Public domain-verification token, served at the domain root per IndexNow.
const key='5bd755335714e8a66b663e556c6a9385'
export const keyPath='/'+key+'.txt'
export function keyResponse(get){
  return new Response(get?key:null,{headers:{'Content-Type':'text/plain; charset=utf-8'}})
}

const state='iris:indexnow:v1'
export async function notify(redis,assets,send=(url,init)=>globalThis.fetch(url,init)){
  const response=await assets.fetch(new Request(publicOrigin+'/indexnow-pages.json'))
  if(!response.ok)throw Error('Missing manifest')
  const hashes=await response.json()
  const paths=Object.keys(pages)
  if(!paths.every(path=>/^[a-f0-9]{64}$/.test(hashes[path])))throw Error('Invalid manifest')
  const last=await redis.get(state)
  const changed=paths.filter(path=>last?.hashes?.[path]!==hashes[path])
  if(!changed.length)return
  // Coordinate isolates and back off on failure. New builds get their own lock.
  const id=paths.map(path=>hashes[path].slice(0,16)).join('-')
  if(!await redis.set(state+':bing:lock:'+id,1,{nx:true,ex:1800}))return
  const request={
    method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},
    signal:AbortSignal.timeout(15000),redirect:'manual',
    body:JSON.stringify({host:new URL(publicOrigin).hostname,key,keyLocation:publicOrigin+keyPath,
      urlList:changed.map(path=>publicOrigin+path)})
  }
  let status
  try{
    const result=await send('https://www.bing.com/indexnow',request)
    status=result.status
  }catch(error){
    status=error?.name==='TimeoutError'?'timeout':error?.name==='TypeError'?'fetch-type-error':'network'
  }
  const attempt={status,count:changed.length,at:new Date().toISOString(),source:'worker'}
  console.log('IndexNow',status,changed.length)
  if(status===200||status===202){
    await redis.set(state,{hashes,...attempt})
  }else{
    // Keep the last accepted hashes intact for a retry. Never persist response bodies.
    await redis.set(state+':last-failure',attempt,{ex:86400})
  }
}

let nextCheck=0
export function afterPage(ctx,assets,getRedis){
  if(Date.now()<nextCheck)return
  nextCheck=Date.now()+1800000
  ctx.waitUntil(Promise.resolve().then(()=>notify(getRedis(),assets))
    .catch(()=>console.warn('IndexNow check failed')))
}
