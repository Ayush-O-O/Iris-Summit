import {committees as prism} from "../frontend/src/committees";

import {Failure} from "./security";
import {z} from "zod";
export const base=(process.env.SUPABASE_URL||"").replace(/\/$/,"");
export const key=process.env.SUPABASE_PUBLISHABLE_KEY||"";
export async function sb(path:string,body?:unknown){
 if(!base||!key)throw new Failure("Staging database not configured.",503);
 const r=await fetch(base+"/rest/v1/"+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!r.ok){
  if(r.status===401||r.status===403)throw new Failure("Public service unavailable.",401);
  if(r.status===429)throw new Failure("Service busy. Try again.",429);
  throw new Failure("Could not confirm the request. Please try again.",502);
 }
 const str=await r.text();
 return str?JSON.parse(str):null;
}
export const committees=["JPC","IPL","IP","BLA","Lok Sabha","UNHRC","UNW","MCC","UNSC","AIPPM","MARVEL"] as const;
export const count=z.int().min(0).max(30).nullable();
export const waitlistSchema=z.strictObject({name:z.string().trim().min(1).max(90),email:z.email().max(254).toLowerCase(),phone:z.string().regex(/^[6-9][0-9]{9}$/)});
export function projectCounts(data:unknown){
 const raw=z.array(z.object({committee:z.string(),filled:count})).parse(data);
 return prism.map(({code})=>({committee:code,filled:raw.find(row=>row.committee===code)?.filled??null}));
}
export async function publicCounts(){
 const codes=prism.map(c=>encodeURIComponent(c.code)).join(",");
 return projectCounts(await sb("iris_seat_counts?select=committee,filled&committee=in.("+codes+")"));
}
