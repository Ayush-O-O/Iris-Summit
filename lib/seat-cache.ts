import {z} from "zod"
import {committees} from "../frontend/src/committees"

const seats=z.array(z.strictObject({
 committee:z.string().refine(code=>committees.some(c=>c.code===code)),
 filled:z.int().min(0).max(30).nullable()
})).max(committees.length).refine(rows=>new Set(rows.map(r=>r.committee)).size===rows.length)
type Counts=z.infer<typeof seats>
type Cache={
 get:(key:string)=>Promise<unknown>
 set:(key:string,value:unknown,options:{ex:number})=>Promise<unknown>
}
async function bounded<T>(read:()=>Promise<T>){
 let cancel=()=>{}
 try{
  return await Promise.race([read(),new Promise<undefined>(resolve=>{const timer=setTimeout(()=>resolve(undefined),250);cancel=()=>clearTimeout(timer)})])
 }catch{return undefined}
 finally{cancel()}
}

// Cache only the allowlisted public projection. Expire even a delayed write at its original deadline.
export async function cachedSeats(cache:Cache|null,project:string,load:()=>Promise<Counts>,defer?:(job:Promise<unknown>)=>void){
 if(!cache||!project)return load()
 const key='iris:prism:seats:v1:'+new URL(project).hostname
 const hit=z.strictObject({at:z.number(),rows:seats}).safeParse(await bounded(()=>cache.get(key)))
 const now=Date.now()
 if(hit.success&&hit.data.at<=now&&now-hit.data.at<10000)return hit.data.rows
 const rows=seats.parse(await load())
 const save=bounded(()=>cache.set(key,{at:now,rows},{ex:10}))
 if(defer)defer(save)
 else await save
 return rows
}
