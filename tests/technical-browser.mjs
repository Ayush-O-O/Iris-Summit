import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright-core'
import {workspace} from '../portal/api/portal.mjs'
import {IT} from '../portal/api/roles.mjs'
import assert from 'node:assert/strict'
const rows=[{kind:'User',id:'a',identity:'test',email:'tech@example.invalid',name:'Test technician',status:'Active'}, {id:'p',name:'IRIS Prism',kind:'Event',status:'Draft'},{id:'m',e:'p',kind:'Member',user:'a',status:'Active',roles:[IT,'Founder']}]
const b=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
try{
const page=await b.newPage()
const errors=[]
page.setDefaultTimeout(4000)
page.on('pageerror',e=>errors.push(e.message))
let attempts=0,fail=false
await page.route('**/*',async r=>{
 const u=new URL(r.request().url())
 if(u.pathname==='/api/portal'){
  const w=workspace(rows,'a',Object.fromEntries(u.searchParams))
  if(r.request().method()==='POST'){
   const body=await new Response(r.request().postDataBuffer(),{headers:{'content-type':r.request().headers()['content-type']}}).formData()
   w.apply(body.get('key'),JSON.parse(body.get('values')))
   return r.fulfill({json:{ok:true}})
  }
  return r.fulfill({json:{...w.view,revision:1}})
 }
 if(u.pathname==='/api/live')return r.fulfill({status:204})
 if(u.pathname==='/api/telemetry'){
  attempts++
  if(fail)return r.fulfill({status:503})
  return r.fulfill({json:{at:Date.now(),databaseMs:51,backupRun:{state:"ok",at:Date.now()},restoreRun:{state:"failed",at:Date.now()},counts:{rows:33,dbBytes:13317811,members:2,linked:2,pending:2,actions:19,signals:5,privateBytes:72614,privateCount:2,papers:0,proofs:0,assets:1},assets:{state:'ok',ms:220},privateFiles:{state:'ok'},cache:{state:'ok',keys:2,ms:12},mail:{state:'ok',requests:4,delivered:3},worker:{state:'setup'}}})
 }
 return r.fulfill({path:'dist'+(u.pathname==='/portal'?'/portal/index.html':u.pathname)})
})
for(const width of [1440,1024,375,320]){
 await page.setViewportSize({width,height:900})
 await page.goto('http://iris.invalid/portal')
 await page.getByText('3 delivered').waitFor()
 assert.equal(await page.locator('.reading').count(),9)
 await page.getByText('Archive checked',{exact:true}).waitFor()
 assert.match(await page.getByText('Recovery',{exact:true}).locator('../..').innerText(),/Restore · Failed/)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 if(process.env.IRIS_CAPTURE)await page.screenshot({path:'/tmp/tech-'+width+'.png'})
}
await page.setViewportSize({width:1440,height:900})
fail=true
await page.getByText('Refresh readings').click()
await page.getByText(/last successful check/).waitFor()
fail=false
await page.getByText('Refresh readings').click()
await page.getByText(/last successful check/).waitFor({state:'hidden'})
await page.locator('aside').getByText('Infrastructure',{exact:true}).click()
await page.getByText('Record allowance',{exact:true}).click()
await page.selectOption('[name=service]','Redis')
await page.fill('[name=unit]','commands')
await page.fill('[name=used]','85')
await page.fill('[name=limit]','100')
await page.locator('dialog button.primary').click()
await page.getByText('85% · Warning').waitFor()
await page.getByLabel('Profile and roles').click()
await page.locator('dialog select').selectOption('Founder')
await page.getByText('Executive overview').waitFor()
assert.equal(await page.locator('.reading').count(),0)
assert.deepEqual(errors,[])
console.log('PASS technical desktop and mobile views, retry, allowance, role switch',attempts)
}finally{await b.close()}
