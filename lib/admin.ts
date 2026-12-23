import {NextRequest} from "next/server";
import {decodeJwt} from "jose";
import {z} from "zod";
import {auth,sb,loginSchema,dashboardSchema,seatsSchema,logoutToken} from "./supabase";
import {current,remove,issue,Failure,limit,trustedIp,json} from "./security";
function expires(token:string,maxSeconds:number){
 const exp=decodeJwt(token).exp;
 if(!exp)throw new Failure("Invalid session.",401);
 return Math.min(exp*1000,Date.now()+maxSeconds*1000);
}
export async function admin(req:NextRequest,path:string,b:unknown){
 if(path==="logout"){
  z.strictObject({}).parse(b);
  const old=await current(req);const response=await issue(req,null);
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
   // Verify existing v11 allowlist BEFORE enrolling a factor or issuing any cookie.
   if(await sb("rpc/iris_portal_access",{portal:"admin"},s.access_token)!==true)throw new Failure("Access denied for this portal.",403);
   const {data:factors,error:factorError}=await client.mfa.listFactors();
   if(factorError)throw new Failure("Authenticator unavailable.",503);
   let factor=factors.totp.find(f=>f.status==="verified")?.id,qr="",setupKey="";
   if(!factor){
    for(const f of factors.all.filter(f=>f.status==="unverified"&&f.factor_type==="totp"))await client.mfa.unenroll({factorId:f.id});
    const {data:f,error:e}=await client.mfa.enroll({factorType:"totp",issuer:"IRIS MUN"});
    if(e||!f)throw new Failure("Authenticator enrollment unavailable.",503);
    factor=f.id;qr=f.totp.qr_code;setupKey=f.totp.secret;
   }
   return issue(req,{mode:"pending",access:s.access_token,refresh:s.refresh_token,factor,email:body.email,expires:expires(s.access_token,300)},{mfa:true,qr,setupKey});
  }catch(e){await logoutToken(s.access_token);throw e}
 }
 const s=await current(req);
 if(!s)throw new Failure("Session expired. Sign in again.",401);
 if(path==="mfa"){
  if(s.mode!=="pending"||!s.factor||!s.refresh)throw new Failure("Sign in again.",401);
  const {code}=z.strictObject({code:z.string().regex(/^\d{6}$/)}).parse(b);
  await limit("mfa-ip",trustedIp(req),5,900);await limit("mfa-account",s.email,5,900);
  const client=auth();const setup=await client.setSession({access_token:s.access,refresh_token:s.refresh});
  if(setup.error)throw new Failure("Session expired.",401);
  const {data,error}=await client.mfa.challengeAndVerify({factorId:s.factor,code});
  if(error||!data?.access_token||decodeJwt(data.access_token).aal!=="aal2")throw new Failure("Invalid authenticator code.",400);
  if(!await remove(req))throw new Failure("Verification already used. Sign in again.",401);
  try{
   const dashboard=await sb("rpc/iris_admin_dashboard",{page_no:0,term:""},data.access_token);
   return issue(req,{mode:"active",access:data.access_token,email:s.email,expires:expires(data.access_token,1800)},dashboard);
  }catch(e){await logoutToken(data.access_token);throw e}
 }
 if(s.mode!=="active"||decodeJwt(s.access).aal!=="aal2")throw new Failure("Authenticator verification required.",401);
 await limit("admin-requests",s.email,100,60);
 if(path==="dashboard")return json(await sb("rpc/iris_admin_dashboard",dashboardSchema.parse(b),s.access));
 if(path==="seats")return json(await sb("rpc/iris_admin_seats",seatsSchema.parse(b),s.access));
 throw new Failure("Unknown action.",404);
}
