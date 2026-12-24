import {z} from "npm:zod@4.6.7";
import { csv, xlsx } from "./export.mjs";
const base = Deno.env.get("SUPABASE_URL")!;
const publishable = Deno.env.get("SUPABASE_ANON_KEY")!;
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,"Content-Type":"application/json"}});
class Failure extends Error{constructor(message:string,readonly status=400){super(message)}}
const uuid=z.uuid(), date=z.iso.date(), priority=z.enum(["low","normal","high","urgent"]), status=z.enum(["open","working","done"]);
const short=(n:number)=>z.string().trim().min(1).max(n);
const note=z.string().max(2000);
const fields={title:short(180),assignee:uuid,priority,dueDate:date.nullable(),notes:note};
const range={from:date.optional(),to:date.optional()};
const member=z.strictObject({email:z.email().max(254).toLowerCase(),name:short(100),department:short(80),division:z.enum(["secretariat","advisory","usg","eb","ca"]),designation:short(80),invite:z.boolean()}).superRefine((v,ctx)=>{
 const choices:Record<string,string[]>={secretariat:["Founder","President","Secretary General","Director General"],advisory:["Chief Advisor","Advisor"],usg:["USG"],eb:["Chair","Co-Chair"],ca:["Campus Ambassador"]};
 if(!["secretariat","advisory"].includes(v.division)&&!choices[v.division].includes(v.designation))ctx.addIssue({code:"custom",message:"Invalid designation"});
 if(v.division==="secretariat"&&v.department!=="Secretariat"||v.division==="advisory"&&v.department!=="Advisory Board"||v.division==="ca"&&v.department!=="Campus Ambassadors")ctx.addIssue({code:"custom",message:"Invalid department"});
});
const schemas={
 me:z.strictObject({}),
 snapshot:z.strictObject({}),
 "portal/me":z.strictObject({portal:z.enum(["ambassador","chair-scoring"])}),
 members:z.strictObject({}),
 tasks:z.strictObject({assignee:uuid.optional(),priority:priority.optional(),status:status.optional()}),
 "tasks/create":z.strictObject(fields),
 "tasks/update":z.strictObject({id:uuid,version:z.int().positive(),status:status.optional(),title:fields.title.optional(),priority:priority.optional(),assignee:uuid.optional(),dueDate:date.nullable().optional(),notes:note.optional()}),
 logs:z.strictObject(range),
 "logs/save":z.strictObject({workDate:date,hours:z.number().positive().max(24).multipleOf(.25),note:z.string().max(500)}),
 attendance:z.strictObject(range),
 "attendance/save":z.strictObject({member:uuid,workDate:date,state:z.enum(["present","absent","excused"])}),
 export:z.strictObject({table:z.enum(["tasks","logs","attendance"]),format:z.enum(["csv","xlsx"]),...range}),
 "members/add":member,
 "members/toggle":z.strictObject({id:uuid,enabled:z.boolean()}),
 "members/reset":z.strictObject({id:uuid}),
 "password/change":z.strictObject({password:z.string().min(14).max(72).refine(s=>new TextEncoder().encode(s).byteLength<=72)})
};
const ops:Record<string,string>={"portal/me":"portal_me","tasks/create":"task_create","tasks/update":"task_update","logs/save":"log_save","attendance/save":"attendance_save","members/add":"member_add","members/toggle":"member_toggle"};
async function privateCall(path:string,body:unknown,method="POST"){
 const res=await fetch(base+path,{method,headers:{apikey:secret,Authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(!res.ok){const e=await res.json().catch(()=>({}));
  if(e.code==="42501")throw new Failure("Access denied or session expired",403);
  if(e.code==="40001")throw new Failure("Record changed. Refresh and try again.",409);
  if(e.message==="Too many staff requests")throw new Failure("Too many requests. Try in one minute.",429);
  if(e.message==="Invitation limit reached")throw new Failure("Invitation limit reached. Try in one hour.",429);
  if(e.message==="Account already assigned")throw new Failure("This account is already assigned.",409);
  if(e.message==="Confirmed Auth account required")throw new Failure("Create and confirm the person's Auth account first.",409);
  if(e.message==="Choose a different password")throw new Failure(e.message,400);
  if(e.message==="Reset already in progress")throw new Failure("Try again in two minutes.",409);
  if(res.status===429)throw new Failure("Service busy. Try later.",429);
  throw new Failure("Operation could not be completed. Check details or refresh.",409);
 }
 const text=await res.text();return text?JSON.parse(text):null;
}
const sha=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
async function verified(req:Request){
 const token=req.headers.get("Authorization")?.match(/^Bearer ([\w.-]{20,8192})$/)?.[1];
 if(!token)throw new Failure("Sign in first",401);
 const response=await fetch(base+"/auth/v1/user",{headers:{apikey:publishable,Authorization:"Bearer "+token},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Failure(response.status>=500?"Authentication service unavailable":"Sign in again",response.status>=500?503:401);
 const user=await response.json();
 // Auth server has authenticated this exact JWT. Claims are still checked against DB sessions.
 const raw=token.split(".")[1];const jwt=JSON.parse(atob(raw.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(raw.length/4)*4,"=")));
 if(jwt.sub!==user.id||!user.email_confirmed_at||!uuid.safeParse(jwt.session_id).success||jwt.exp<=Math.floor(Date.now()/1000))throw new Failure("Verified account required",403);
 return {uid:uuid.parse(user.id),sid:uuid.parse(jwt.session_id)};
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return json({error:"Use POST"},405);
 try{
  const url=new URL(req.url);if(url.search)throw new Failure("Query parameters are not accepted");
  const path=url.pathname.split("/iris-staff/")[1]??"";
  if(!Object.hasOwn(schemas,path))throw new Failure("Not found",404);
  const who=await verified(req);
  if(!req.headers.get("content-type")?.startsWith("application/json"))throw new Failure("Use JSON",415);
  const reader=req.body?.getReader();if(!reader)throw new Failure("Body required");
  const chunks:Uint8Array[]=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw new Failure("Request too large",413)}chunks.push(value)}
  const body=new Uint8Array(size);let off=0;for(const c of chunks){body.set(c,off);off+=c.length}
  const data=schemas[path as keyof typeof schemas].parse(JSON.parse(new TextDecoder().decode(body))) as Record<string,any>;
  const dispatch=(op:string,p:unknown)=>privateCall("/rest/v1/rpc/iris_staff_dispatch",{...who,op,p});
  if(path==="members/reset"||path==="password/change"){
   const temporary=path==="members/reset";
   const password=temporary?"Iris!"+Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,"0")).join(""):data.password;
   const digest=await sha(password);
   const reset=await dispatch(temporary?"reset_begin":"password_begin",temporary?{id:data.id}:{digest});
   await privateCall("/auth/v1/admin/users/"+reset.id,{password},"PUT");
   await privateCall("/rest/v1/rpc/iris_staff_reset_finish",{uid:who.uid,target:reset.id,ticket:reset.ticket,mode:temporary?"temporary":"personal",digest:temporary?digest:null});
   return json(temporary?{temporaryPassword:password}:{message:"Password replaced. Sign in again."});
  }
  if(path==="members/add"){
   const {invite,...fields}=data;
   if(invite){
    await dispatch("invite_prepare",{email:fields.email});
    // Supabase sends the invitation OTP using the project's configured invite template.
    const invited=await privateCall("/auth/v1/invite",{email:fields.email}).catch(()=>{throw new Failure("Invitation could not be sent. Check SMTP settings, email address and Supabase email rate limits.",409)});
    const invitedId=uuid.parse(invited.id);
    await dispatch("member_add",{...fields,invitedId});
    return json({invited:true});
   }
   await dispatch("member_add",fields);return json({invited:false});
  }
  const payload=await dispatch(ops[path]||path,data);
  if(path==="export"){
   if(payload.length>5000)throw new Failure("Export exceeds 5,000 rows. Narrow the range.",413);
   const output=data.format==="csv"?csv(data.table,payload):xlsx(data.table,payload);
   return new Response(output,{headers:{...headers,"Content-Type":data.format==="csv"?"text/csv;charset=utf-8":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","Content-Disposition":'attachment; filename="iris-'+data.table+'.'+data.format+'"',"Access-Control-Expose-Headers":"Content-Disposition"}});
  }
  if(path==="snapshot"&&payload.tasks?.length>500)throw new Failure("More than 500 tasks. Archive completed tasks.",413);
  if(path==="tasks"&&payload.length>500)throw new Failure("More than 500 tasks. Apply filters.",413);
  if(Array.isArray(payload)&&payload.length>5000)throw new Failure("Narrow the date range.",413);
  return json(payload);
 }catch(e){if(e instanceof Failure)return json({error:e.message},e.status);if(e instanceof z.ZodError||e instanceof SyntaxError)return json({error:"Check the supplied fields."},400);return json({error:"Service unavailable. Retry."},503)}
});
