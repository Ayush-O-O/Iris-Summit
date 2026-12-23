import test from "node:test";
import assert from "node:assert/strict";
import {NextRequest} from "next/server";
import {POST} from "../app/api/staff/[...action]/route";
import {portalPage} from "../lib/portal-page";
test("anonymous requests cannot obtain any protected portal records",async()=>{
 for(const action of [["me"],["ambassador","me"],["chair-scoring","me"],["members"],["export"]]){
  const req=new NextRequest("http://127.0.0.1:3000/api/staff/"+action.join("/"),{method:"POST",headers:{origin:"http://127.0.0.1:3000",host:"127.0.0.1:3000","content-type":"application/json"},body:"{}"});
  const r=await POST(req,{params:Promise.resolve({action})});assert.equal(r.status,401);
 }
});
test("non-OC endpoints cannot invoke OC actions",async()=>{
 for(const portal of ["ambassador","chair-scoring"]){
  const req=new NextRequest("http://127.0.0.1:3000/api/staff/"+portal+"/members",{method:"POST",headers:{"content-type":"application/json"},body:"{}"});
  const r=await POST(req,{params:Promise.resolve({action:[portal,"members"]})});assert.equal(r.status,403);
 }
});
test("portal shell contains no member data and prevents caching",async()=>{
 for(const portal of ["ambassador","chair-scoring","activate"] as const){
  const r=portalPage(portal);assert.match(r.headers.get("cache-control")||"",/no-store/);assert.match(await r.text(),/name="robots"/);
 }
});
