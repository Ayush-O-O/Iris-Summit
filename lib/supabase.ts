import {publicMatrix} from './matrix'
import {committees as prism} from "../frontend/src/committees";
import project from "./project.json";
import {Failure} from "./security";
import {z} from "zod";
export const base=(process.env.SUPABASE_URL||project.url).replace(/\/$/,"");
export const key=process.env.SUPABASE_PUBLISHABLE_KEY||project.publishableKey;
export async function sb(path:string,body?:unknown){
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
export async function publicCounts(){
 if(process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_URL){
   const res=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/iris_v4_counts',{
     method:'POST',headers:{apikey:process.env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'},
     body:'{}',cache:'no-store',signal:AbortSignal.timeout(5000)
   })
   if(!res.ok)throw new Failure('Seat counts unavailable',503)
   return publicMatrix(prism,await res.json())
 }
 const raw=z.array(z.object({committee:z.enum(committees),filled:count})).parse(await sb("iris_seat_counts?select=committee,filled"));
 return raw.filter(row=>prism.some(c=>c.code===row.committee)).map(({committee,filled})=>({committee,filled}));
}
