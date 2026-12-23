import {NextRequest} from "next/server";
import {z} from "zod";
import {admin} from "@/lib/admin";
import {publicCounts,sb,waitlistSchema} from "@/lib/supabase";
import {Failure,json,readJson,limit,trustedIp} from "@/lib/security";
export const runtime="nodejs";
export const dynamic="force-dynamic";
type Context={params:Promise<{path:string[]}>};
function fail(e:unknown){
 if(e instanceof Failure)return json({error:e.message},e.status);
 if(e instanceof z.ZodError||e instanceof SyntaxError)return json({error:"Check the supplied fields."},400);
 return json({error:"Service unavailable. Please try again."},503);
}
export async function GET(req:NextRequest,ctx:Context){
 try{
  if(req.nextUrl.search)throw new Failure("Query parameters not accepted.",400);
  const p=(await ctx.params).path.join("/");
  if(p==="seat-counts")return json(await publicCounts());
  throw new Failure("Not found.",404);
 }catch(e){return fail(e)}
}
export async function POST(req:NextRequest,ctx:Context){
 try{
  if(req.nextUrl.search)throw new Failure("Query parameters not accepted.",400);
  const p=(await ctx.params).path.join("/");
  const body=await readJson(req);
  if(p==="waitlist"){
   const data=waitlistSchema.parse(body);
   await limit("waitlist-ip",trustedIp(req),8,60);
   await limit("waitlist-email",data.email,4,900);
   await sb("rpc/iris_join_waitlist",data);return json({ok:true});
  }
  if(["admin/login","admin/mfa","admin/dashboard","admin/seats","admin/logout"].includes(p))return await admin(req,p.slice(6),body);
  throw new Failure("Not found.",404);
 }catch(e){return fail(e)}
}
