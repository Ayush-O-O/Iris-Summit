import {chromium} from "playwright-core"
import chrome from "@sparticuz/chromium"
import assert from "node:assert/strict"
import {createServer} from "vite"
import {readFile,writeFile,mkdtemp,rm} from "node:fs/promises"
import {teamEditor} from '../frontend/team-editor.mjs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
const team=await mkdtemp(join(tmpdir(),'iris-team-'))
await writeFile(join(team,'roster.js'),'window.IRIS_TEAM=[]')
const server=await createServer({configFile:false,root:resolve('frontend'),publicDir:resolve('public'),plugins:[teamEditor(team)],server:{host:'127.0.0.1',port:5187,strictPort:true}})
await server.listen()
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args.filter(arg=>!arg.includes("disable-web-security"))})
try{
 const p=await browser.newPage({reducedMotion:"reduce"})
 p.setDefaultTimeout(18000)
 const base="http://127.0.0.1:5187"
 const data=[{group:"secretariat",role:"Founder",name:"Test founder"}]
 const roster=()=>p.route("**/team/roster.js",r=>r.fulfill({contentType:"application/javascript",body:"window.IRIS_TEAM="+JSON.stringify(data)}))
 await roster()
 await p.goto(base+"/editor.html")
 await p.locator(".editor-switch button").last().click()
 await p.getByText("+ Add CA").click()
 await p.getByLabel("Name",{exact:true}).fill("Test Ambassador")
 await p.locator('input[type=file]').setInputFiles("public/assets/logo.webp")
 await p.waitForSelector(".preview .ready")
 assert.equal(await p.locator("textarea").count(),0)
 await p.unrouteAll()
 const save=p.waitForResponse(r=>r.url().endsWith('/__iris_team'))
 await p.getByRole("button",{name:/save all changes/i}).click()
 const result=await save
 assert.equal(result.status(),200)
 const members=(await result.json()).people
 assert.deepEqual(members[0],data[0])
 assert.equal(members[1].group,"ca")
 assert.equal(members[1].role,"Campus Ambassador")
 assert.match(members[1].image,/\.webp$/)
 const photo=await readFile(join(team,"photos",members[1].image.split("/").pop()))
 assert.equal(photo.toString('ascii',8,12),'WEBP')
 for(let i=1;i<=50;i++)data.push({...members[1],name:"Member "+i})
 await roster()
 await p.route("**/team/photos/*.webp",r=>r.fulfill({body:photo,contentType:"image/webp"}))
 for(const width of [1440,390,320]){
  await p.setViewportSize({width,height:850})
  await p.goto(base+"/campus-ambassador#ambassadors")
  await p.waitForSelector('.ca-frame .ready')
  assert.equal(await p.locator('.ca-portraits li').count(),12)
  assert.equal(await p.locator('.ca-portraits :is(button,a)').count(),0)
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.getByLabel('Page 5',{exact:true}).click()
  assert.equal(await p.locator('.ca-portraits li').count(),2)
  await p.getByRole('searchbox').fill("Member 29")
  assert.equal(await p.locator('.ca-portraits li').count(),1)
  await p.getByRole('searchbox').fill("xyz")
  await p.getByText("Clear search").click()
  assert.equal(await p.locator('.ca-portraits li').count(),12)
 }
 await p.goto(base+"/teams")
 await p.waitForSelector(".member-card")
 assert.equal(await p.locator(".member-card").count(),1)
 console.log("CA creation, WebP, 50 profiles, pagination, search and team separation passed")
}finally{await browser.close();await server.close();await rm(team,{recursive:true,force:true})}
