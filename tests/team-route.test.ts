import test from "node:test";
import assert from "node:assert/strict";
import {documentResponse} from "../lib/document";
import {GET} from "../app/teams/route";
test("public team directory uses local assets and homepage menu links to it",async()=>{
 const r=await GET();assert.equal(r.status,200);assert.match(r.headers.get("content-security-policy")!,/frame-ancestors 'none'/);
 const html=await r.text();assert.match(html,/\/team\/roster\.js/);assert.match(html,/\/iris-ui\/main\.js/);
 const home=await (await documentResponse("index.html")).text();
 assert.ok(home.includes("/iris-ui/main.js"));
});
