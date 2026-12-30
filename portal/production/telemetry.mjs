import {need,IT} from '../api/roles.mjs'
import {json} from '../api/service.mjs'
import {b2Bucket} from './b2.mjs'
import {headMedia,mediaIssue} from './media.mjs'

const number = n => {
  if(!Number.isFinite(n) || n<0)throw Error()
  return n
}
async function inspect(fn) {
  const start=Date.now()
  let timer
  try {
    const value=await Promise.race([fn(), new Promise((_,reject)=>{timer=setTimeout(reject,5500)})])
    return {...value,ms:Date.now()-start}
  } catch {return {state:'failed'}}
  finally {clearTimeout(timer)}
}
async function report(send,url,opts) {
  const res=await send(url,{...opts,signal:AbortSignal.timeout(4500),redirect:'manual',cache:'no-store'})
  if([401,403].includes(res.status))return {denied:true}
  if(!res.ok)throw Error()
  return res.json()
}
async function workers(env,send){
  if(!env.IRIS_CF_ANALYTICS_TOKEN || !env.IRIS_CF_ACCOUNT_ID)return {state:'setup'}
  const now=Date.now()
  const data=await report(send,'https://api.cloudflare.com/client/v4/graphql',{
    method:'POST',headers:{Authorization:'Bearer '+env.IRIS_CF_ANALYTICS_TOKEN,'content-type':'application/json'},
    body:JSON.stringify({
      query:`query Usage($account:string,$start:string,$end:string){
        viewer { accounts(filter:{accountTag:$account}) {
          workersInvocationsAdaptive(limit:1,filter:{scriptName:"iris-summit",datetime_geq:$start,datetime_leq:$end}){
            sum { requests errors subrequests }
          }
        }}
      }`,
      variables:{account:env.IRIS_CF_ACCOUNT_ID,start:new Date(now-86400000).toISOString(),end:new Date(now).toISOString()}
    })
  })
  if(data.denied)return {state:'denied'}
  if(data.errors?.length)throw Error()
  const sum=data.data.viewer.accounts[0].workersInvocationsAdaptive[0]?.sum
  if(!sum)return {state:'empty'}
  return {state:'ok',requests:number(sum.requests),errors:number(sum.errors),subrequests:number(sum.subrequests)}
}
export async function telemetry(req,env,identity,store,redis,send=fetch){
  const q=new URL(req.url).searchParams,event=q.get('event')
  need(q.get('role')===IT && event && /^[\w-]{1,80}$/.test(event))
  const started=Date.now()
  const db=await store.telemetry(identity,event)
  need(db,'Technical access required.',403)
  const databaseMs=Date.now()-started
  const [cache,privateFiles,assets,mail,worker]=await Promise.all([
    inspect(async()=>{
      const [pong,keys]=await redis.pipeline().ping().dbsize().exec()
      if(pong!=='PONG')throw Error()
      return {state:'ok',keys:number(keys)}
    }),
    inspect(async()=>{
      if(!env.B2_PRIVATE_BUCKET||!env.B2_ENDPOINT||!env.B2_KEY_ID||!env.B2_APPLICATION_KEY)return {state:'setup'}
      if(!db.privateSample)return {state:'empty'}
      await b2Bucket(env,send).head(db.privateSample)
      return {state:'ok'}
    }),
    inspect(async()=>{
      if(mediaIssue(env))return {state:'setup'}
      if(!db.assetSample)return {state:'empty'}
      await headMedia(env,db.assetSample,send)
      return {state:'ok'}
    }),
    inspect(async()=>{
      if(!env.BREVO_API_KEY)return {state:'setup'}
      const data=await report(send,'https://api.brevo.com/v3/smtp/statistics/aggregatedReport?days=1',
        {headers:{'api-key':env.BREVO_API_KEY}})
      if(data.denied)return {state:'denied'}
      return {state:'ok',requests:number(data.requests),delivered:number(data.delivered)}
    }),
    inspect(()=>workers(env,send))
  ])
  // Never return object keys, upstream error bodies, account IDs or credentials.
  const counts={}
  for(const key of ['dbBytes','rows','linked','members','pending','tickets','papers','proofs','privateCount','privateBytes','assets','signals','actions'])
    counts[key]=number(db[key])
  return json({at:Date.now(),databaseMs,counts,cache,privateFiles,assets,mail,worker,
    backup:['Pending','In progress','In review','Approved','Completed','Blocked'].includes(db.backupNote)?db.backupNote:null})
}
