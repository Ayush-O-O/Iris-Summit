import {NextRequest} from "next/server";
import {decodeJwt} from "jose";
import {z} from "zod";
import {auth,loginSchema,logoutToken,base,key,sb} from "@/lib/supabase";
import {current,remove,issue,Failure,limit,trustedIp,json} from "./session";
function expires(token:string,maxSeconds:number){
 const exp=decodeJwt(token).exp;
 if(!exp)throw new Failure("Invalid session.",401);
 return Math.min(exp*1000,Date.now()+maxSeconds*1000);
}
export async function staff(req:NextRequest,path:string,b:unknown,portal="staff"){
 if(path==="activate"){
  const body=z.strictObject({email:z.email().max(254).toLowerCase(),code:z.string().regex(/^\d{6}$/),password:z.string().min(14).max(72).refine(s=>new TextEncoder().encode(s).byteLength<=72)}).parse(b);
  await limit("invite-ip",trustedIp(req),5,900);await limit("invite-account",body.email,5,900);
  const client=auth();
  const {data,error}=await client.verifyOtp({email:body.email,token:body.code,type:"invite"});
  if(error||!data.session)throw new Failure("Invalid or expired invitation code.",400);
  try{
   const allowed=await Promise.all(["staff","ambassador","chair-scoring"].map(portal=>sb("rpc/iris_portal_access",{portal},data.session!.access_token)));
   if(!allowed.includes(true))throw new Failure("No active IRIS membership. Contact the Secretariat.",403);
   const update=await client.updateUser({password:body.password});
   if(update.error)throw new Failure("Could not set password. Contact the Secretariat.",409);
   return json({ok:true});
  }finally{await logoutToken(data.session.access_token)}
 }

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
   if(await sb("rpc/iris_portal_access",{portal},s.access_token)!==true)throw new Failure("Access denied for this portal.",403);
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
   await forward(portal==="staff"?"me":"portal/me",portal==="staff"?{}:{portal},data.access_token);
   return issue(req,{mode:"active",access:data.access_token,email:s.email,expires:expires(data.access_token,1800)},{ok:true});
  }catch(e){await logoutToken(data.access_token);throw e}
 }
 if(s.mode!=="active"||decodeJwt(s.access).aal!=="aal2")throw new Failure("Authenticator verification required.",401);
 await limit("staff-requests",s.email,100,60);
 if(await sb("rpc/iris_portal_access",{portal},s.access)!==true)throw new Failure("Access denied for this portal.",403);
 if(portal!=="staff"&&path==="me"){z.strictObject({}).parse(b);return forward("portal/me",{portal},s.access)}
 if(path==="members/add")await limit("member-add",s.email,10,3600);
 return forward(path,b,s.access);
}
async function forward(path:string,b:unknown,access:string){
 const r=await fetch(base+"/functions/v1/iris-staff/"+path,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify(b),cache:"no-store",signal:AbortSignal.timeout(25000)});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Failure(e.error||"Staff access unavailable.",r.status)}
 return new Response(r.body,{headers:{"Cache-Control":"private, no-store","Content-Type":r.headers.get("content-type")||"application/json",...(path==="export"?{"Content-Disposition":"attachment"}:{})}});
}
