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
 const hidden=/Prism|inaugural|2027|online|offline|in.person|venue|booth|standee|150 planned/i
 for(const width of [1440,390,320]){
  await page.setViewportSize({width,height:900})
  for(const path of ["/","/events","/event-02","/sponsorship","/prism"]){
   const result=await page.goto(origin+path)
   assert.equal(result.status(),200)
   await page.waitForSelector("main")
   const content=await page.innerText(path==="/"?"#sponsorship":"main")
   if(["/","/event-02","/sponsorship"].includes(path)){
    assert.match(content,/event 02/i)
    if(path!=="/event-02")assert.doesNotMatch(content,hidden)
    else assert.doesNotMatch(await page.innerText(".feature"),hidden)
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+" "+width)
   assert.equal(await page.getAttribute("header a.accent","href"),"/prism")
   if(process.env.IRIS_SCREENSHOTS&&width===1440)await page.screenshot({path:"/tmp/ev"+path.slice(1)+".png"})
   if(width===1440&&(path==="/"||path==="/sponsorship")){
    const waiting=page.waitForEvent("download")
    await page.getByText("Download enquiry draft").first().click()
    const body=await (await waiting).createReadStream()
    let txt=""
    for await(const chunk of body)txt+=chunk
    assert.match(txt,/Event 02/)
    assert.doesNotMatch(txt,hidden)
   }
  }
 }
 for(const ext of ["txt","html"]){
  const body=await (await fetch(origin+"/assets/partnership-brief."+ext)).text()
  assert.match(body,/Event 02/i)
  assert.doesNotMatch(body,hidden)
 }
 assert.deepEqual(errors,[])
 console.log("Event pages, responsive layout, drafts and sponsor briefs passed")
}finally{await browser?.close();server.kill()}
