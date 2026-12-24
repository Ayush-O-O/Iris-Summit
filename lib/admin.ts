import {NextRequest} from "next/server";
import {z} from "zod";
import {auth,sb,loginSchema,dashboardSchema,seatsSchema,logoutToken} from "./supabase";
import {current,issue,Failure,limit,trustedIp,json} from "./security";
export async function admin(req:NextRequest,path:string,b:unknown){
 if(path==="logout"){
  z.strictObject({}).parse(b);
  const old=await current(req).catch(()=>null);const response=await issue(req,null);
  if(old)await logoutToken(old.access);
  return response;
 }
 if(path==="login"){
  const body=loginSchema.parse(b);
  await limit("login-ip",trustedIp(req),5,900);await limit("login-account",body.email,5,900);
  const client=auth();
  const {data,error}=await client.signInWithPassword(body);
  if(error||!data.session||!data.user?.email_confirmed_at)throw new Failure("Sign-in failed. Check your IRIS credentials.",401);
  const s=data.session;
  try{
   // Verify existing v11 allowlist before issuing any cookie.
   if(await sb("rpc/iris_portal_access",{portal:"admin"},s.access_token)!==true)throw new Failure("Access denied for this portal.",403);
   const dashboard=await sb("rpc/iris_admin_dashboard",{page_no:0,term:""},s.access_token);
   return issue(req,{mode:"active",access:s.access_token,refresh:s.refresh_token,email:body.email,expires:s.expires_at!*1000},{ok:true,dashboard});
  }catch(e){await logoutToken(s.access_token);throw e}
 }
 const s=await current(req);
 if(!s)throw new Failure("Session expired. Sign in again.",401);
 if(s.mode!=="active")throw new Failure("Sign in again.",401);
 if(path==="mfa")throw new Failure("Sign in again using email and password.",401);
 await limit("admin-requests",s.email,100,60);
 if(path==="dashboard")return json(await sb("rpc/iris_admin_dashboard",dashboardSchema.parse(b),s.access));
 if(path==="seats")return json(await sb("rpc/iris_admin_seats",seatsSchema.parse(b),s.access));
 throw new Failure("Unknown action.",404);
}
