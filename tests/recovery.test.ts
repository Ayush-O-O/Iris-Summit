import test from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {POST} from "../app/api/staff/[...action]/route";
import {portalPage} from "../lib/portal-page";
const origin="http://127.0.0.1:3000";
function submit(path:string,body:unknown,from=origin){
 return POST(new NextRequest(origin+"/api/staff/"+path,{method:"POST",headers:{origin:from,host:"127.0.0.1:3000","content-type":"application/json"},body:JSON.stringify(body)}),{params:Promise.resolve({action:path.split("/")})});
}
test("recovery forms are non-cacheable and accept leading zeros and 6–10 digit codes",async()=>{
 const res=portalPage("recover"); const html=await res.text();
 assert.match(res.headers.get("cache-control")!,/no-store/);
 for(const label of ['id="recover-request"','id="recover-confirm"','pattern="[0-9]{6,10}"']) assert.ok(html.includes(label));
 assert.ok((await portalPage("activate").text()).includes('pattern="[0-9]{6,10}"'));
});
test("recovery validates all fields and rejects cross-origin requests",async()=>{
 assert.equal((await submit("recover/request",{email:"user@example.org",role:"owner"})).status,400);
 assert.equal((await submit("recover/request",{email:"user@example.org"},"https://other.example.org")).status,403);
 for(const code of [12345678,"12345","12345678901","abcdef"]){
  assert.equal((await submit("recover/confirm",{email:"user@example.org",code,password:"Example secret password!"})).status,400);
 }
});
test("recovery uses Supabase OTP, requires membership and revokes sessions; no live requests",async(t)=>{
 const calls:{path:string,body:any}[]=[];
 const user={id:"00000000-0000-4000-8000-000000000001",aud:"authenticated",role:"authenticated",email:"user@example.org",email_confirmed_at:"2026-12-24T00:00:00Z",app_metadata:{},user_metadata:{},created_at:"2026-12-24T00:00:00Z"};
 const session={access_token:"mock-access-token",refresh_token:"mock-refresh-token",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user};
 let canAccess=false,expired=false;
 t.mock.method(globalThis,"fetch",async(input:RequestInfo|URL,init?:RequestInit)=>{
  const u=new URL(typeof input==="string"?input:input instanceof URL?input.href:input.url);
  const body=typeof init?.body==="string"?JSON.parse(init.body):null;
  calls.push({path:u.pathname+u.search,body});
  if(u.pathname.endsWith("/recover"))return Response.json({});
  if(u.pathname.endsWith("/verify"))return expired?Response.json({code:403,error_code:"otp_expired",msg:"expired"},{status:403}):Response.json(session);
  if(u.pathname.endsWith("/iris_portal_access"))return Response.json(canAccess&&body.portal==="staff");
  if(u.pathname.endsWith("/user"))return Response.json(user);
  if(u.pathname.endsWith("/logout"))return new Response(null,{status:204});
  throw Error("Unexpected mocked endpoint");
 });
 const req=await submit("recover/request",{email:"USER@example.org"});
 assert.equal(req.status,200);assert.deepEqual(await req.json(),{ok:true});assert.equal(calls[0].body.email,"user@example.org");
 const body={email:"user@example.org",code:"01234567",password:"Example secret password!"};
 expired=true;assert.equal((await submit("recover/confirm",body)).status,400);
 expired=false;assert.equal((await submit("recover/confirm",body)).status,403);assert.ok(!calls.some(c=>c.path.endsWith("/user")));
 canAccess=true;const result=await submit("recover/confirm",body);
 assert.equal(result.status,200);assert.deepEqual(await result.json(),{ok:true});assert.equal(result.headers.get("set-cookie"),null);
 assert.ok(calls.some(c=>c.path.endsWith("/verify")&&c.body.type==="recovery"&&c.body.token==="01234567"));
 assert.ok(calls.some(c=>c.path.endsWith("/user")&&c.body.password===body.password));
 assert.ok(calls.some(c=>c.path.includes("/logout?scope=global")));
});
