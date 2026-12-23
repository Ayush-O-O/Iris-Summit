import {createHash,randomBytes} from "node:crypto";
import {isIP} from "node:net";
import {NextRequest,NextResponse} from "next/server";
import {Redis} from "@upstash/redis";
import {Ratelimit} from "@upstash/ratelimit";
export class Failure extends Error {constructor(message:string,public status=400){super(message)}}
export const assert=(ok:unknown,message:string,status=400):asserts ok => {if(!ok)throw new Failure(message,status)};
export const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export type Session={mode:"pending"|"active";access:string;refresh?:string;factor?:string;email:string;expires:number};
const global=globalThis as typeof globalThis & {irisStaffSessions?:Map<string,{s:Session,until:number}>;irisStaffRates?:Map<string,{hits:number,until:number}>};
const sessions=global.irisStaffSessions??=new Map();
const rates=global.irisStaffRates??=new Map();
const prod=()=>process.env.NODE_ENV==="production";
const cookie=()=>prod()?"__Host-iris_oc":"iris_oc_dev";
const hash=(value:string)=>createHash("sha256").update(value).digest("hex");
const redis = () => {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (url && token) {
    return new Redis({ url, token });
  }

  const kvUrl = process.env.KV_REST_API_URL;
  const kvToken = process.env.KV_REST_API_TOKEN;

  if (kvUrl && kvToken) {
    return new Redis({
      url: kvUrl,
      token: kvToken
    });
  }

  return null;
};
function requireRedis(){const r=redis();if(!r&&prod())throw new Failure("Server setup incomplete: Redis required.",503);return r}
function tokenFrom(req:NextRequest){const token=req.cookies.get(cookie())?.value;return token&&/^[a-zA-Z0-9_-]{43}$/.test(token)?token:null}
const storageKey=(token:string)=>"iris:oc:session:"+hash(token);
function cleanup<T extends {until:number}>(map:Map<string,T>){for(const [k,v] of map)if(v.until<=Date.now())map.delete(k)}
export async function current(req:NextRequest){
 const token=tokenFrom(req);if(!token)return null;
 const r=requireRedis();const key=storageKey(token);
 const s=r?await r.get<Session>(key):sessions.get(key)?.s;
 return s&&s.expires>Date.now()?s:null;
}
export async function remove(req:NextRequest){
 const token=tokenFrom(req);if(!token)return 0;
 const r=requireRedis(),key=storageKey(token);
 return r?await r.del(key):Number(sessions.delete(key));
}
export async function issue(req:NextRequest,s:Session|null,payload:unknown={}){
 await remove(req);
 const response=json(payload);
 if(!s){response.cookies.set(cookie(),"",{httpOnly:true,secure:prod(),sameSite:"strict",path:"/",maxAge:0});return response}
 const ttl=Math.floor((s.expires-Date.now())/1000);
 if(ttl<=0)throw new Failure("Session expired.",401);
 const r=requireRedis(),token=randomBytes(32).toString("base64url"),key=storageKey(token);
 if(r)await r.set(key,s,{ex:ttl});
 else{cleanup(sessions);sessions.set(key,{s,until:s.expires})}
 response.cookies.set(cookie(),token,{httpOnly:true,secure:prod(),sameSite:"strict",path:"/",maxAge:ttl});
 return response;
}
export function validOrigin(req:NextRequest){
 const origin=req.headers.get("origin");
 const expected=process.env.APP_ORIGIN;
 if(expected)return origin===expected;
 if(prod())return false;
 // Local dev is bound to loopback; refuse cross-origin requests even locally.
 try{const u=new URL(origin||"");return ["localhost","127.0.0.1","[::1]"].includes(u.hostname)&&u.host===req.headers.get("host")&&(u.protocol==="http:"||u.protocol==="https:")}catch{return false}
}
export function trustedIp(req:NextRequest){
 if(process.env.VERCEL==="1"){const v=req.headers.get("x-vercel-forwarded-for")?.trim();if(v&&isIP(v))return v}
 // Use a shared bucket on other hosts rather than trusting spoofable headers.
 return prod()?"shared-server":"local";
}
export async function limit(scope:string,key:string,max:number,seconds:number){
 const r=requireRedis(),bucket="iris:v11:rate:"+scope+":"+hash(key);
 if(r){
  const limiter=new Ratelimit({redis:r,limiter:Ratelimit.fixedWindow(max,`${seconds} s`),prefix:"iris:v11:limit",timeout:3000});
  const hit=await limiter.limit(bucket);
  if(!hit.success||hit.reason==="timeout")throw new Failure("Too many requests. Try again later.",429);
 }else{
  cleanup(rates);const n=rates.get(bucket)||{hits:0,until:Date.now()+seconds*1000};
  if(n.hits>=max)throw new Failure("Too many requests. Try again later.",429);
  n.hits++;rates.set(bucket,n);
 }
}
export async function readJson(req:NextRequest){
 if(!validOrigin(req))throw new Failure("Invalid request origin.",403);
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")throw new Failure("Use JSON.",415);
 const reader=req.body?.getReader();if(!reader)throw new Failure("Request body missing.",400);
 const chunks:Uint8Array<ArrayBufferLike>[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();throw new Failure("Payload too large.",413)}chunks.push(value)}
 return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
