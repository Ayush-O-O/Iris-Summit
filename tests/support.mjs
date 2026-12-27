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
 await page.waitForSelector('.tier')
 assert.equal(await page.locator('.tier').count(),3)
 assert.doesNotMatch(await page.locator('body').textContent(),/Vanguard/)
 for(const route of ['fundraiser','sponsorship']){
  if(await page.locator('.navSwitch').isVisible())await page.locator('.navSwitch').click()
  await page.locator('nav a[href="/'+route+'"]').click()
  await page.waitForSelector('.support')
  for(const width of [1440,390,320]){
   await page.setViewportSize({width,height:900})
   await page.evaluate(()=>scrollTo(0,0))
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),route+' '+width)
   if(process.env.IRIS_SCREENSHOTS&&width!==320)await page.screenshot({path:'/tmp/'+route+width+'.png',fullPage:true})
  }
  if(route==='fundraiser'){
   assert.match(await page.innerText('main'),/Donations are closed/)
   assert.equal(await page.locator('form').count(),0)
  }else{
   await page.locator('.tier-line').last().click()
   assert.equal(await page.locator('li').count(),13)
   const dl=page.waitForEvent('download')
   await page.getByText('Download enquiry draft').click()
   assert.match((await dl).suggestedFilename(),/Olympian/)
  }
 }
 assert.deepEqual(errors,[])
 console.log('Support pages passed')
}finally{await browser?.close();server.kill()}
