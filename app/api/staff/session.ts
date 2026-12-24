import {createHash} from "node:crypto";
import {isIP} from "node:net";
import {NextRequest} from "next/server";
import {Ratelimit} from "@upstash/ratelimit";
import {createSessionStore,Failure,json,prod,requireRedis} from "@/lib/session-store";
export {Failure,json} from "@/lib/session-store";
export type {Session} from "@/lib/session-store";
export const assert=(ok:unknown,message:string,status=400):asserts ok => {if(!ok)throw new Failure(message,status)};
const global=globalThis as typeof globalThis & {irisStaffRates?:Map<string,{hits:number,until:number}>};
const rates=global.irisStaffRates??=new Map();
const hash=(v:string)=>createHash("sha256").update(v).digest("hex");
function cleanup<T extends {until:number}>(map:Map<string,T>){for(const [k,v] of map)if(v.until<=Date.now())map.delete(k)}
export const {current,remove,issue}=createSessionStore("iris:oc:session:","__Host-iris_oc","iris_oc_dev");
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
