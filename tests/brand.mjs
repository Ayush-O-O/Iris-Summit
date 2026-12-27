import {chromium} from "playwright-core"
import chrome from "@sparticuz/chromium"
import {spawn} from "node:child_process"
import assert from "node:assert/strict"
const origin="http://127.0.0.1:3134"
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port","3134"],{stdio:"inherit"})
let browser
try{
 for(let i=0;i<60;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,200))}
 browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
 const page=await browser.newPage({reducedMotion:"reduce"})
 page.setDefaultTimeout(10000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin+'/prism')
 await page.waitForSelector('.prismLinks')
 assert.equal(await page.locator('header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(25, 23, 24)')
 for(const width of [1440,1331,1200,1081,1024,420,390,360,320]){
  await page.setViewportSize({width,height:820})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
  assert.ok(await page.locator("header").evaluate(el=>el.offsetHeight<125),'header '+width)
  if(process.env.IRIS_SCREENSHOTS&&[390,1440,320].includes(width))await page.screenshot({path:'/tmp/pr'+width+'.png'})
  if(width>430)continue
  await page.locator('.navSwitch').click()
  await page.locator('nav summary').first().click()
  await page.locator('nav a[href="/delegate-portal"]').waitFor()
  await page.locator('.profile summary').click()
  await page.locator('.profile .drop').waitFor()
  assert.equal(await page.locator('nav').isVisible(),false)
  await page.locator('.navSwitch').click()
  assert.equal(await page.locator('.profile .drop').isVisible(),false)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('nav').isVisible(),false)
 }
 await page.goto(origin+'/events')
 await page.waitForSelector('.seriesPass')
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:850})
  if(process.env.IRIS_SCREENSHOTS)await page.screenshot({path:'/tmp/series'+width+'.png'})
 }
 await page.getByLabel('Next event').click()
 assert.equal(await page.locator('.showcase .accent').getAttribute('href'),'/event-02')
 await page.getByLabel('Previous event').click()
 assert.equal(await page.locator('.showcase .accent').getAttribute('href'),'/prism')
 await page.goto(origin+'/contact#helplines')
 await page.waitForSelector('.phoneLine')
 assert.deepEqual(await page.locator('.phoneLine span').allTextContents(),['Chief of Delegate Affairs','Delegate Affairs','Founder','President','Advisor'])
 if(process.env.IRIS_SCREENSHOTS)await page.screenshot({path:'/tmp/role.png'})
 assert.deepEqual(errors,[])
 console.log("Brand, header, mobile menus, event invitations and contacts passed")
}finally{await browser?.close();server.kill()}
