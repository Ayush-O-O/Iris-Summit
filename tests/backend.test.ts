import test from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {waitlistSchema,seatsSchema,dashboardSchema} from "../lib/supabase";
import {current,issue,remove,validOrigin,trustedIp} from "../lib/security";
import {documentResponse} from "../lib/document";
import {GET,POST} from "../app/api/[...path]/route";
const origin="http://127.0.0.1:3000";
test("strict waitlist, no extra fields, Indian mobile",()=>{
 const b={name:"Test",email:"a@example.org",phone:"9999999999"};
 assert.ok(waitlistSchema.safeParse(b).success);
 assert.ok(!waitlistSchema.safeParse({...b,role:"admin"}).success);
 assert.ok(!waitlistSchema.safeParse({...b,phone:"abc"}).success);
 assert.ok(!seatsSchema.safeParse({code:"JPC",previous_count:null,new_count:31}).success);
 assert.ok(!dashboardSchema.safeParse({page_no:-1,term:""}).success);
});
test("same-origin and no spoofable IP headers",()=>{
 const r=new NextRequest(origin+"/api/waitlist",{headers:{host:"127.0.0.1:3000",origin:origin,"x-forwarded-for":"192.0.2.1","x-real-ip":"192.0.2.2"}});
 assert.ok(validOrigin(r));assert.equal(trustedIp(r),"local");
 assert.ok(!validOrigin(new NextRequest(origin,{headers:{host:"127.0.0.1:3000",origin:"https://example.org"}})));
});
test("opaque session cookie and logout revocation",async()=>{
 const req=new NextRequest(origin);
 const token="not-for-the-browser";
 const response=await issue(req,{mode:"active",email:"test@example.org",access:token,expires:Date.now()+60000});
 const header=response.headers.get("set-cookie")!;
 assert.match(header,/HttpOnly/i);assert.match(header,/SameSite=strict/i);assert.ok(!header.includes(token));
 const signed=new NextRequest(origin,{headers:{cookie:header.split(";")[0]}});
 assert.equal((await current(signed))?.access,token);
 await remove(signed);assert.equal(await current(signed),null);
});
test("anonymous admin denial, malformed payload rejection and no query tokens",async()=>{
 const ctx=(path:string[])=>({params:Promise.resolve({path})});
 function req(path:string,body:unknown){return new NextRequest(origin+"/api/"+path,{method:"POST",headers:{host:"127.0.0.1:3000",origin,"content-type":"application/json"},body:JSON.stringify(body)})}
 assert.equal((await POST(req("admin/dashboard",{page_no:0,term:""}),ctx(["admin","dashboard"]))).status,401);
 assert.equal((await POST(req("waitlist",{name:"Test",email:"a@example.org",phone:"bad"}),ctx(["waitlist"]))).status,400);
 assert.equal((await GET(new NextRequest(origin+"/api/seat-counts?token=not-allowed"),ctx(["seat-counts"]))).status,400);
});
test("original documents served with inline script hashes, anti-framing and private login",async()=>{
 for(const file of ["committees.html","event-01.html","admin.html","index.html"] as const){
 const res=await documentResponse(file);const content=await res.text();
 assert.match(content,/^<!doctype html>/i);assert.match(res.headers.get("content-security-policy")!,/frame-ancestors 'none'/);
 if(file==="committees.html"||file==="event-01.html")assert.match(res.headers.get("content-security-policy")!,/sha256-/);
 if(file==="admin.html")assert.match(res.headers.get("cache-control")!,/no-store/);
 }
});
