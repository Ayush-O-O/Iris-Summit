import {committees as prism} from "../frontend/src/committees";
import {createClient} from "@supabase/supabase-js";
import project from "./project.json";
import {Failure} from "./security";
import {z} from "zod";
export const base=(process.env.SUPABASE_URL||project.url).replace(/\/$/,"");
export const key=process.env.SUPABASE_PUBLISHABLE_KEY||project.publishableKey;
export function auth(){return createClient(base,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store",signal:AbortSignal.timeout(12000)})}}).auth}
export async function sb(path:string,body?:unknown,access?:string){
 const r=await fetch(base+"/rest/v1/"+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,...(access?{Authorization:"Bearer "+access}:{}),"Content-Type":"application/json"},body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!r.ok){
  if(r.status===401||r.status===403)throw new Failure("Account not authorised or session expired.",401);
  if(r.status===429)throw new Failure("Service busy. Try again.",429);
  throw new Failure("Could not confirm the request. Please try again.",502);
 }
 const str=await r.text();
 return str?JSON.parse(str):null;
}
export const committees=["JPC","IPL","IP","BLA","Lok Sabha","UNHRC","UNW","MCC","UNSC","AIPPM","MARVEL"] as const;
export const count=z.int().min(0).max(30).nullable();
export const waitlistSchema=z.strictObject({name:z.string().trim().min(1).max(90),email:z.email().max(254).toLowerCase(),phone:z.string().regex(/^[6-9][0-9]{9}$/)});
export const seatsSchema=z.strictObject({code:z.enum(committees),previous_count:count,new_count:count});
export const dashboardSchema=z.strictObject({page_no:z.int().min(0).max(10000),term:z.string().trim().max(90)});
export const loginSchema=z.strictObject({email:z.email().max(254).toLowerCase(),password:z.string().min(1).max(256)});
export async function publicCounts(){
 const raw=z.array(z.object({committee:z.enum(committees),filled:count})).parse(await sb("iris_seat_counts?select=committee,filled"));
 return raw.filter(row=>prism.some(c=>c.code===row.committee)).map(({committee,filled})=>({committee,filled}));
}
export async function logoutToken(access:string){try{await fetch(base+"/auth/v1/logout?scope=local",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access},cache:"no-store",signal:AbortSignal.timeout(5000)})}catch{}}
