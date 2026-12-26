import {chromium} from "playwright-core"
import chrome from "@sparticuz/chromium"
import {spawn} from "node:child_process"
import assert from "node:assert/strict"
const origin="http://127.0.0.1:3123"
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","3123"],{stdio:"inherit"})
let browser
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
 const page=await browser.newPage({reducedMotion:"reduce"})
 page.setDefaultTimeout(20000)
 const errors=[]
 page.on("pageerror",err=>{console.log(err);errors.push(err.message)})
 const form='https://docs.google.com/forms/d/e/1FAIpQLSe3woo_rkz4oGQMZNwMd-cqDUU7HC3sfMXdp-doGWfXXskc9w/viewform'
 await page.goto(origin)
 await page.locator("nav summary").first().click()
 await page.locator('nav a[href="/campus-ambassador"]').click()
 await page.waitForSelector(".ca")
 assert.equal(await page.locator('footer a[href="/campus-ambassador"]').count(),1)
 assert.deepEqual(await page.locator("main a[target=_blank]").evaluateAll(items=>items.map(a=>a.href)),[form,form])
 assert.match(await page.locator(".ca-terms").innerText(),/subject to change.*does not guarantee/)
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900})
  await page.locator('a[href="#perks"]').click()
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.evaluate(()=>scrollTo(0,0))
  if(process.env.IRIS_SCREENSHOTS)await page.screenshot({path:"/tmp/ca-"+width+".png",fullPage:true,timeout:40000})
 }
 assert.deepEqual(errors,[])
 console.log("Campus page checks passed")
}finally{await browser?.close();server.kill()}
