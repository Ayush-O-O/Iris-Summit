import {chromium} from "playwright-core";
import chrome from "@sparticuz/chromium";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args});
try {
 const page=await browser.newPage({reducedMotion:"reduce"});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 page.on("console",msg=>{if(msg.type()==="error"&&msg.text().includes("Content Security Policy"))errors.push(msg.text())});
 await page.route("https://iris.test/**",async route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(pathname==="/team/photos/test.webp")return route.fulfill({path:path.resolve("public/assets/logo.webp"),contentType:"image/webp"});
   if(pathname==="/team/roster.js")return route.fulfill({contentType:"application/javascript",body:"window.IRIS_TEAM="+JSON.stringify(["secretariat","secretariat","secretariat","secretariat","advisory","advisory",...Array(7).fill("usg")].map((group,i)=>({group,role:i===7?"USG Finance":"Test position",name:"Test Member "+i,image:i===0?"/team/photos/test.webp":""})))});

   const file=pathname==="/teams"?path.resolve("site/teams.html"):path.resolve("public","."+pathname);
   const mime={".html":"text/html",".css":"text/css",".js":"application/javascript",".webp":"image/webp"};
   try{await route.fulfill({body:await fs.readFile(file),contentType:mime[path.extname(file)]||"application/octet-stream",headers:{"Content-Security-Policy":"default-src 'self';script-src 'self';style-src 'self' 'unsafe-inline';img-src 'self' data:;form-action 'none'"}})}catch{await route.fulfill({status:404,body:"Not found"})}
 });
 for (const width of [1440,390,320]){
   await page.setViewportSize({width,height:960});await page.goto("https://iris.test/teams");
   assert.equal(await page.locator(".member-card").count(),13);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"horizontal overflow at "+width);
   if(process.env.IRIS_SCREENSHOTS)await page.screenshot({path:"/tmp/iris-team-"+width+".png",fullPage:true,animations:"disabled"});
   await page.locator(".member-card").first().scrollIntoViewIfNeeded();await page.locator(".member-card .photo.ready").first().waitFor({timeout:30000});
   await page.getByRole("button",{name:"Advisory Board",exact:true}).click();
   assert.equal(await page.locator(".member-card").count(),2);
   await page.getByRole("button",{name:"All teams",exact:true}).click();
   await page.getByRole("searchbox").fill("finance");assert.equal(await page.locator(".member-card").count(),1);
   await page.getByRole("searchbox").fill("no match");assert.equal(await page.locator(".member-card").count(),0);
   await page.getByRole("button",{name:"Clear search and filters"}).click();assert.equal(await page.locator(".member-card").count(),13);
   await page.locator("[data-filter=usg]").click();assert.equal(await page.locator(".member-card").count(),7);
   await page.locator(".member-card").first().click();await page.keyboard.press("ArrowRight");assert.equal(await page.locator("#index").textContent(),"2 / 7");await page.keyboard.press("Escape");await page.locator("#layout").click();assert.ok(await page.locator("#team-groups.list").count());
 }
 assert.deepEqual(errors,[]);
 console.log("Teams directory: filters, search, reset, portrait, list and profile navigation and responsive widths passed.");
}finally{await browser.close()}
