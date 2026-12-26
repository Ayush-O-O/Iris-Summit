import {chromium} from "playwright-core"
import chrome from "@sparticuz/chromium"
import {spawn} from "node:child_process"
import assert from "node:assert/strict"
const origin="http://127.0.0.1:3127"
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","3127"],{stdio:"inherit"})
let browser
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
 const page=await browser.newPage({reducedMotion:"reduce"})
 page.setDefaultTimeout(10000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin)
 await page.locator('nav summary').last().click()
 await page.locator('nav a[href="/contact"]').click()
 await page.waitForSelector(".irisDesk")
 const phones=["7061760200","9334241135","7858886517","7050114104","7739433709"]
 for(const number of phones){
  for(const prefix of ["tel:+91","https://wa.me/91"])assert.equal(await page.locator('a[href="'+prefix+number+'"]').count(),1)
 }
 for(const channel of ["mailto:iris.summit.27@gmail.com","https://www.instagram.com/iris_summit_27"])assert.equal(await page.locator('a[href="'+channel+'"]').count(),2)
 await page.evaluate(()=>{window.open=url=>{window.testUrl=url;return null}})
 await page.fill('[name=name]','Test')
 await page.fill('[name=reply]','test@example.com')
 await page.fill('[name=subject]','Event 02')
 await page.fill('textarea','Question & details')
 await page.selectOption('select',phones[4])
 await page.click('form button')
 const url=new URL(await page.evaluate(()=>window.testUrl))
 assert.equal(url.pathname,'/917739433709')
 assert.match(url.searchParams.get('text'),/Question & details/)
 await page.locator("nav summary").first().click()
 await page.locator('nav a[href="/delegate-portal"]').click()
 await page.waitForSelector('.irisDesk h1')
 assert.match(await page.innerText('h1'),/Delegate Portal/)
 let shell
 for(const path of ["/contact","/delegate-portal","/","/teams","/prism","/committees","/events","/event-02","/sponsorship","/fundraiser","/about","/campus-ambassador"]){
  await page.goto(origin+path)
  await page.waitForSelector("footer")
  const html=await page.locator("header,footer").evaluateAll(els=>els.map(el=>el.outerHTML).join(""))
  shell??=html
  assert.equal(html,shell)
  assert.doesNotMatch(html,/Delegate Allocations|staff|admin/i)
  for(const width of [1440,1024,390,320]){
   await page.setViewportSize({width,height:900})
   assert.ok(await page.locator(".waDesk").evaluate(el=>el.clientHeight<60),path+" footer wrap "+width)
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+" "+width)
   if(process.env.IRIS_SCREENSHOTS&&path==="/contact"&&[1440,320].includes(width))await page.screenshot({path:"/tmp/contact"+width+".png",fullPage:true})
  }
 }
 assert.deepEqual(errors,[])
 console.log("Contact, links, draft, portal and shared shell passed")
}finally{await browser?.close();server.kill()}
