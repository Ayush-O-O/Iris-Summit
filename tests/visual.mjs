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
 await page.route("**/api/**",route=>route.fulfill({json:route.request().url().endsWith("/waitlist")?{ok:true}:[{committee:"MARVEL",filled:17}]}))
 let shell
 for(const width of [1440,390,320,1024]){
  await page.setViewportSize({width,height:900})
  for(const path of ["/","/teams","/prism","/committees"]){
   console.log(path,width);await page.goto(origin+path)
   await page.waitForSelector("main")
   const markup=await page.locator("header,footer").evaluateAll(els=>els.map(el=>el.outerHTML).join(""))
   shell??=markup
   assert.equal(markup,shell)
   assert.doesNotMatch(markup,/staff|admin|OC workspace|Notify Me|Online MUN/i)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+" overflow "+width)
   if(process.env.IRIS_SCREENSHOTS&&width===1440&&["/committees","/prism"].includes(path))await page.screenshot({path:"/tmp/"+(path.slice(1)||"home")+width+".png"})
  }
 }
 await page.goto(origin)
 await page.locator(".profile summary").click()
 await page.locator(".profile button").click()
 await page.waitForSelector("dialog[open]")
 await page.keyboard.press("Escape")
 await page.locator("#compare").click()
 assert.equal(await page.locator(".tier[open]").count(),4)
 await page.locator("header .accent").click()
 await page.waitForURL(origin+"/prism")
 await page.locator("#start").click()
 await page.locator("#reset").click()
 await page.fill("[name=name]","Test Delegate")
 await page.fill("[name=email]","test@example.com")
 await page.fill("[name=phone]","9000000000")
 await page.click("form button")
 await page.getByText(/You’re on the IRIS/).waitFor()
 await page.locator(".line").last().click()
 await page.waitForSelector(".floor")
 assert.equal(await page.locator("#centre").textContent(),"MARVEL")
 await page.locator("article button").click()
 await page.waitForSelector(".solid")
 assert.equal(await page.locator(".solid").count(),17)
 assert.equal(await page.locator(".seats svg").count(),30)
 await page.keyboard.press("Escape")
 await page.locator(".choices button").nth(2).click()
 assert.equal(await page.locator("#centre").textContent(),"Lok Sabha")
 for(const path of ["event-01","summit","event-01.html","committees.html","teams.html","index.html","iris-prism"]){
  await page.goto(origin+"/"+path)
  await page.waitForSelector("main")
 }
 assert.deepEqual(errors,[])
 console.log("Public pages, aliases, responsive shell, profile, Prism, interest list and matrix passed.")
}finally{await browser?.close();server.kill()}
