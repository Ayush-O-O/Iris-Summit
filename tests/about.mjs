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
 await page.goto(origin)
 await page.locator("nav summary").last().click()
 await page.locator('nav a[href="/about"]').click()
 await page.waitForSelector(".archive")
 assert.equal(await page.locator(".archive-history article").count(),4)
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900})
  await page.evaluate(()=>scrollTo(0,0))
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  if(process.env.IRIS_SCREENSHOTS)await page.screenshot({path:"/tmp/about-"+width+".png",fullPage:true,timeout:40000})
  await page.locator(".archive-envelope").click()
  const letter=page.locator("dialog[open]")
  await letter.waitFor()
  assert.match(await letter.innerText(),/I am fourteen/)
  if(process.env.IRIS_SCREENSHOTS&&width===1440)await page.screenshot({path:"/tmp/letter.png",timeout:40000})
  await letter.locator(".archive-sign").scrollIntoViewIfNeeded()
  await letter.locator(".signed").waitFor()
  await page.keyboard.press("Escape")
  await page.locator(".archive-index a").last().click()
  await page.waitForSelector('#chapter-4')
  await page.waitForSelector('.archive-index a[href="#chapter-4"][aria-current]')
  await page.locator(".archive-note button").click()
  assert.equal(await letter.evaluate(el=>el.scrollTop),0)
  await page.getByLabel("Close letter").click()
 }
 assert.deepEqual(errors,[])
 console.log("About navigation, scroll timeline, mobile widths and founding letter passed")
}finally{await browser.close();server.kill()}
