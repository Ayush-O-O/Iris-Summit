import {chromium} from "playwright-core";
import chrome from "@sparticuz/chromium";
import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const original=process.env.IRIS_V11_ORIGINAL||path.resolve("../IRIS-Summit-v11");
const current=process.cwd(),browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args});
const counts=[{committee:"JPC",filled:7},{committee:"IPL",filled:null},{committee:"IP",filled:null},{committee:"BLA",filled:null},{committee:"Lok Sabha",filled:null},{committee:"UNHRC",filled:null},{committee:"UNW",filled:null},{committee:"MCC",filled:null}];
const fixture={counts:Object.fromEntries(counts.map(x=>[x.committee,x.filled])),total:0,matches:0,people:[]};
const html=["index.html","committees.html","event-01.html","admin.html"];
const cssTypes={".js":"application/javascript",".css":"text/css",".html":"text/html",".webp":"image/webp",".txt":"text/plain",".json":"application/json"};
let writes=0;
async function setup(page,old){
 await page.route("**/*",async r=>{
 const url=new URL(r.request().url()),file=url.pathname.slice(1)||"index.html";
 if(url.hostname.endsWith("supabase.co")||file.startsWith("api/")){
  const op=file.split("/").at(-1),cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type, authorization"};
  if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers:cors});
  if(op==="seat-counts"||op==="iris_seat_counts")return r.fulfill({json:counts,headers:cors});
  if(op==="waitlist"||op==="iris_join_waitlist"){writes++;return r.fulfill({json:{ok:true},headers:cors})}
  if(op==="login")return r.fulfill({json:{mfa:true,qr:"",setupKey:""}});
  if(op==="mfa"||op==="dashboard")return r.fulfill({json:fixture});
  if(op==="seats")return r.fulfill({json:true});
  return r.fulfill({json:{}});
 }
 const abs=old?path.join(original,file):path.join(current,html.includes(file)?"site":"public",file);
 try{
  const body=await fs.readFile(abs),headers={};
  if(!old&&html.includes(file)){
   const hashes=[...body.toString().matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].filter(m=>m[1].trim()).map(m=>"'sha256-"+createHash("sha256").update(m[1].replace(/\r\n/g,"\n")).digest("base64")+"'");
   headers["Content-Security-Policy"]="default-src 'self'; script-src 'self' "+hashes.join(" ")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
  }
  return r.fulfill({body,contentType:cssTypes[path.extname(file)]||"application/octet-stream",headers})
 }catch{return r.fulfill({status:404,body:"Not found"})}
 });
}
try{
 const old=await browser.newPage({reducedMotion:"reduce"}),page=await browser.newPage({reducedMotion:"reduce"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("console",msg=>{if(msg.type()==="error"&&msg.text().includes("Content Security Policy"))errors.push(msg.text())});
 await setup(old,true);await setup(page,false);
 for(const width of [1440,390]){
  for(const p of [old,page])await p.setViewportSize({width,height:920});
  for(const f of html){
   for(const [p,host] of [[old,"original.test"],[page,"migrated.test"]]){await p.goto("https://"+host+"/"+f);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150)}
   const a=await old.screenshot({animations:"disabled"}),b=await page.screenshot({animations:"disabled"});
   if(!a.equals(b)){await fs.writeFile("/tmp/v11-old-diff.png",a);await fs.writeFile("/tmp/v11-new-diff.png",b);}
   assert.ok(a.equals(b),f+" screenshot changed at "+width);
   if(f==="index.html"&&width===1440)await fs.writeFile("/tmp/iris-v11-next-desktop.png",b);
   if(f==="index.html"&&width===390)await fs.writeFile("/tmp/iris-v11-next-mobile.png",b);
   console.log("PIXEL MATCH",width,f);
  }
 }
 await page.setViewportSize({width:1440,height:920});
 await page.goto("https://migrated.test/index.html");
 await page.locator(".notify").first().click();const d=page.locator("dialog");
 await d.locator('[name=name]').fill("Demo");await d.locator('[name=email]').fill("demo@example.org");await d.locator('[name=phone]').fill("9999999999");await d.locator("#submit").click();await page.getByText("You’re on the waitlist.",{exact:true}).waitFor();assert.equal(writes,1);await d.locator("#close").click();
 await page.locator("#compare").click();
 assert.ok(await page.locator(".tier").first().evaluate(e=>e.open));
 await page.goto("https://migrated.test/committees.html");await page.locator("#matrix").click();await page.getByText("7 of 30 seats filled",{exact:true}).waitFor();assert.equal(await page.locator("#chairs .filled").count(),7);
 await page.goto("https://migrated.test/event-01.html");await page.locator("#start").click();await page.waitForTimeout(100);await page.locator("#reset").click();
 await page.goto("https://migrated.test/admin.html");await page.locator("#email").fill("demo@example.org");await page.locator("#password").fill("test-password");await page.locator("#login button").click();await page.locator("#mfaCode").fill("123456");await page.locator("#mfa button").first().click();await page.locator("#desk").waitFor({state:"visible"});await page.locator("#out").click();await page.locator("#login").waitFor({state:"visible"});
 assert.deepEqual(errors,[]);console.log("PASS waitlist, sponsorship, matrix, timer, admin MFA and sign-out with mock API");
}finally{await browser.close()}
