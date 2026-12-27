import test from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {waitlistSchema} from "../lib/supabase";
import {validOrigin,trustedIp} from "../lib/security";
import {documentResponse} from "../lib/document";
import {GET,POST} from "../app/api/[...path]/route";
const origin="http://127.0.0.1:3000";
test("strict waitlist, no extra fields, Indian mobile",()=>{
 const b={name:"Test",email:"a@example.org",phone:"9999999999"};
 assert.ok(waitlistSchema.safeParse(b).success);
 assert.ok(!waitlistSchema.safeParse({...b,role:"admin"}).success);
 assert.ok(!waitlistSchema.safeParse({...b,phone:"abc"}).success);
});
test("same-origin and no spoofable IP headers",()=>{
 const r=new NextRequest(origin+"/api/waitlist",{headers:{host:"127.0.0.1:3000",origin:origin,"x-forwarded-for":"192.0.2.1","x-real-ip":"192.0.2.2"}});
 assert.ok(validOrigin(r));assert.equal(trustedIp(r),"local");
 assert.ok(!validOrigin(new NextRequest(origin,{headers:{host:"127.0.0.1:3000",origin:"https://example.org"}})));
});
test("removed admin route, malformed payload rejection and no query tokens",async()=>{
 const ctx=(path:string[])=>({params:Promise.resolve({path})});
 function req(path:string,body:unknown){return new NextRequest(origin+"/api/"+path,{method:"POST",headers:{host:"127.0.0.1:3000",origin,"content-type":"application/json"},body:JSON.stringify(body)})}
 assert.equal((await POST(req("admin/dashboard",{page_no:0,term:""}),ctx(["admin","dashboard"]))).status,404);
 assert.equal((await POST(req("waitlist",{name:"Test",email:"a@example.org",phone:"bad"}),ctx(["waitlist"]))).status,400);
 assert.equal((await GET(new NextRequest(origin+"/api/seat-counts?token=not-allowed"),ctx(["seat-counts"]))).status,400);
});
test("original documents served with inline script hashes, anti-framing",async()=>{
 for(const file of ["committees.html","event-01.html","index.html"] as const){
 const res=await documentResponse(file);const content=await res.text();
 assert.match(content,/^<!doctype html>/i);assert.match(res.headers.get("content-security-policy")!,/frame-ancestors 'none'/);
 assert.ok(content.includes("/iris-ui/main.js"));
 }
});

test("retired pages and API routes return 404",async()=>{
 const {GET:page}=await import("../app/[page]/route")
 for(const name of ["staff","admin","admin.html","activate","recover","chair-scoring","ambassador"]){
  assert.equal((await page(new Request(origin+"/"+name),{params:Promise.resolve({page:name})})).status,404)
 }
 for(const route of ["admin/login","staff/login","staff/live","staff/activate","staff/recover/request"]){
  const ctx={params:Promise.resolve({path:route.split("/")})}
  assert.equal((await GET(new NextRequest(origin+"/api/"+route),ctx)).status,404)
  assert.equal((await POST(new NextRequest(origin+"/api/"+route,{method:"POST"}),ctx)).status,404)
 }
})
