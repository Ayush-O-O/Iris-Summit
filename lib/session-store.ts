import {createHash,randomBytes} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {Redis} from "@upstash/redis";
export type Session={mode:"pending"|"active";access:string;refresh?:string;factor?:string;email:string;expires:number};
export class Failure extends Error {constructor(message:string,public status=400){super(message)}}
export const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export const prod=()=>process.env.NODE_ENV==="production";
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
export function requireRedis(){
 const a=process.env.UPSTASH_REDIS_REST_URL,b=process.env.UPSTASH_REDIS_REST_TOKEN,c=process.env.KV_REST_API_URL,d=process.env.KV_REST_API_TOKEN;
 const redis=a&&b?new Redis({url:a,token:b}):c&&d?new Redis({url:c,token:d}):null;
 if(!redis&&prod())throw new Failure("Server setup incomplete: Redis required.",503);
 return redis;
}
const global=globalThis as typeof globalThis & {irisPersistentSessions?:Map<string,Session>;irisRefreshLocks?:Map<string,Promise<Session|null>>};
const local=global.irisPersistentSessions??=new Map(),locks=global.irisRefreshLocks??=new Map();
const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const persistent=(s:Session)=>s.mode==="active"&&!!s.refresh;
export function createSessionStore(namespace:string,productionCookie:string,developmentCookie:string){
 const cookie=()=>prod()?productionCookie:developmentCookie;
 function storage(req:NextRequest){const t=req.cookies.get(cookie())?.value;return t&&/^[a-zA-Z0-9_-]{43}$/.test(t)?namespace+hash(t):null}
 async function read(r:Redis|null,k:string){return r?await r.get<Session>(k):local.get(k)??null}
 async function remove(req:NextRequest){const k=storage(req);if(!k)return 0;const r=requireRedis();return r?await r.del(k):Number(local.delete(k))}
 async function renew(s:Session):Promise<Session|null>{
  const {auth}=await import("./supabase");
  const {data,error}=await auth().refreshSession({refresh_token:s.refresh!});
  // Temporary service failure must not sign the member out.
  if(error){
   if(error.status===400||error.status===401||error.status===403)return null;
   throw new Failure("Session service temporarily unavailable.",503);
  }
  if(!data.session||!data.user?.email_confirmed_at)return null;
  const token=data.session;
  return {...s,access:token.access_token,refresh:token.refresh_token,expires:token.expires_at!*1000};
 }
 async function current(req:NextRequest):Promise<Session|null>{
  const k=storage(req);if(!k)return null;
  const r=requireRedis();let s=await read(r,k);
  if(!s)return null;
  if(s.expires>Date.now()+30000)return s;
  if(!persistent(s))return s.expires>Date.now()?s:null;
  if(!r){
   let job=locks.get(k);
   if(!job){const old=s;job=(async()=>{const n=await renew(old);if(local.get(k)!==old)return null;if(n)local.set(k,n);else local.delete(k);return n})().finally(()=>locks.delete(k));locks.set(k,job)}
   return job;
  }
  const lk=k+":refresh",lock=randomBytes(18).toString("hex");
  for(let attempt=0;attempt<60;attempt++){
   if(await r.set(lk,lock,{nx:true,ex:25})){
    try{
     s=await read(r,k);if(!s)return null;if(s.expires>Date.now()+30000)return s;
     if(!persistent(s))return null;
     const n=await renew(s);
     // Never recreate a session that was signed out while a refresh was running.
     const ok=await r.eval("if redis.call('GET',KEYS[2])~=ARGV[1] or redis.call('EXISTS',KEYS[1])==0 then return 0 end if ARGV[2]=='' then redis.call('DEL',KEYS[1]) else redis.call('SET',KEYS[1],ARGV[2]) end return 1",[k,lk],[lock,n?JSON.stringify(n):""]);
     return ok===1?n:null;
    }finally{await r.eval("if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",[lk],[lock])}
   }
   await sleep(180);s=await read(r,k);if(!s)return null;if(s.expires>Date.now()+30000)return s;
  }
  throw new Failure("Session renewal is busy. Try again.",503);
 }
 async function issue(req:NextRequest,s:Session|null,payload:unknown={}){
  await remove(req);const response=json(payload);
  if(!s){response.cookies.set(cookie(),"",{httpOnly:true,secure:prod(),sameSite:"strict",path:"/",maxAge:0});return response}
  const ttl=Math.floor((s.expires-Date.now())/1000);if(ttl<=0)throw new Failure("Session expired.",401);
  const r=requireRedis(),t=randomBytes(32).toString("base64url"),k=namespace+hash(t);
  if(r){if(persistent(s))await r.set(k,s);else await r.set(k,s,{ex:ttl})}
  else local.set(k,s);
  // Browser cookie limits still apply. There is no application inactivity or absolute session timer.
  response.cookies.set(cookie(),t,{httpOnly:true,secure:prod(),sameSite:"strict",path:"/",maxAge:persistent(s)?400*24*60*60:ttl});
  return response;
 }
 return {current,remove,issue};
}
