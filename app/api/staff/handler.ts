import {NextRequest} from "next/server";
import {z} from "zod";
import {auth,loginSchema,logoutToken,base,key,sb} from "@/lib/supabase";
import {current,issue,Failure,limit,trustedIp,json} from "./session";
export async function staff(req:NextRequest,path:string,b:unknown,portal="staff"){
 if(path==="recover/request"){
  const body=z.strictObject({email:z.email().max(254).toLowerCase()}).parse(b);
  await limit("recover-send-ip",trustedIp(req),5,900);await limit("recover-send-account",body.email,3,900);
  // Do not disclose whether the email exists, is disabled, or received a message.
  await auth().resetPasswordForEmail(body.email);
  return json({ok:true});
 }
 if(path==="activate"||path==="recover/confirm"){
  const recovering=path==="recover/confirm";
  const body=z.strictObject({email:z.email().max(254).toLowerCase(),code:z.string().regex(/^[0-9]{6,10}$/),password:z.string().min(14).max(72).refine(s=>new TextEncoder().encode(s).byteLength<=72)}).parse(b);
  const scope=recovering?"recover-verify":"invite";
  await limit(scope+"-ip",trustedIp(req),5,900);await limit(scope+"-account",body.email,5,900);
  const client=auth();
  const {data,error}=await client.verifyOtp({email:body.email,token:body.code,type:recovering?"recovery":"invite"});
  if(error||!data.session)throw new Failure(recovering?"Invalid or expired recovery code. Request a fresh recovery email.":"Invalid or expired invitation code. Try account recovery.",400);
  try{
   const allowed=await Promise.all(["staff","ambassador","chair-scoring"].map(portal=>sb("rpc/iris_portal_access",{portal},data.session!.access_token)));
   if(!allowed.includes(true))throw new Failure("No active IRIS membership. Contact the Secretariat.",403);
   const update=await client.updateUser({password:body.password});
   if(update.error)throw new Failure("Could not set password. Contact the Secretariat.",409);
   if(recovering){
    // Revoke refresh tokens from other devices after a successful reset.
    // Supabase may keep existing JWTs valid until expiry; existing role checks remain mandatory.
    const revoked=await client.signOut({scope:"global"});
    if(revoked.error)throw new Failure("Password saved, but session revocation could not be confirmed. Contact the Secretariat if needed.",503);
   }
   return json({ok:true});
  }finally{await logoutToken(data.session.access_token)}
 }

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
   const payload=await forward(portal==="staff"?"snapshot":"portal/me",portal==="staff"?{}:{portal},s.access_token).then(r=>r.json());
   return issue(req,{mode:"active",access:s.access_token,refresh:s.refresh_token,email:body.email,expires:s.expires_at!*1000},{ok:true,...(portal==="staff"?{snapshot:payload}:{me:payload})});
  }catch(e){await logoutToken(s.access_token);throw e}
 }
 const s=await current(req);
 if(!s)throw new Failure("Session expired. Sign in again.",401);
 if(s.mode!=="active")throw new Failure("Sign in again.",401);
 if(path==="mfa")throw new Failure("Sign in again using email and password.",401);
 await limit("staff-requests",s.email,100,60);
 if(portal!=="staff"&&await sb("rpc/iris_portal_access",{portal},s.access)!==true)throw new Failure("Access denied for this portal.",403);
 if(portal!=="staff"&&path==="me"){z.strictObject({}).parse(b);return forward("portal/me",{portal},s.access)}
 if(path==="members/add")await limit("member-add",s.email,10,3600);
 return forward(path,b,s.access);
}
async function forward(path:string,b:unknown,access:string){
 const r=await fetch(base+"/functions/v1/iris-staff/"+path,{method:"POST",headers:{apikey:key,Authorization:"Bearer "+access,"Content-Type":"application/json"},body:JSON.stringify(b),cache:"no-store",signal:AbortSignal.timeout(25000)});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw new Failure(e.error||"Staff access unavailable.",r.status)}
 return new Response(r.body,{headers:{"Cache-Control":"private, no-store","Content-Type":r.headers.get("content-type")||"application/json",...(path==="export"?{"Content-Disposition":"attachment"}:{})}});
}
