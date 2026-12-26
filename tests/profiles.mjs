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
 p.setDefaultTimeout(30000)
 p.on("pageerror",e=>console.log(e.message))
 const links={whatsapp:"https://wa.me/1234567890",instagram:"https://instagram.com/test",linkedin:"https://linkedin.com/in/test",x:"https://x.com/test",pinterest:"https://pinterest.com/test"}
 const data=[{group:"usg",trimBlack:true,name:"Sample Name",role:"Logistics",image:"/team/photos/test.svg",bio:"First line\nSecond line",socials:links},{group:"usg",name:"Sample Two",role:"Finance",image:"/team/photos/wide.svg",socials:{x:"https://x.com.invalid/test"}}]
 await p.route("**/team/roster.js",r=>r.fulfill({contentType:"application/javascript",body:"window.IRIS_TEAM="+JSON.stringify(data)}))
 await p.route("**/team/photos/*.svg",r=>r.fulfill({contentType:"image/svg+xml",body:r.request().url().includes("wide")?'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="pink"/></svg>':'<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640"><rect width="360" height="640" fill="black"/><rect y="140" width="360" height="360" fill="pink"/></svg>'}))
 for(const width of [1280,375]){
  await p.setViewportSize({width,height:820})
  await p.goto("http://127.0.0.1:5187/teams")
  await p.waitForSelector(".member-card .photo.ready")
  assert.equal(await p.locator(".iris-social a").count(),5)
  await p.locator(".member-card").first().click()
  await p.waitForSelector("#full-photo .ready")
  assert.equal(await p.locator("#folio .iris-social a").count(),5)
  assert.equal(await p.locator("#story").textContent(),data[0].bio)
  const box=await p.locator("#folio").boundingBox()
  const sizes=await p.locator(".profile-entry").evaluateAll(els=>els.map(el=>[el.offsetWidth,el.offsetHeight]))
  assert.deepEqual(sizes[0],sizes[1])
  for(const ratio of [1,800/450]){
   await p.waitForSelector("#full-photo .ready")
   const rect=await p.locator("#full-photo .print").boundingBox()
   console.log(width,rect.width,rect.height)
   assert.ok(Math.abs(rect.width/rect.height-.8)<.01)
   assert.deepEqual(await p.locator("#folio").boundingBox(),box)
   const fit=await p.locator("#full-photo .portrait-fit").boundingBox()
   assert.ok(Math.abs(fit.width/fit.height-ratio)<.03)
   assert.ok(fit.width<=rect.width+1&&fit.height<=rect.height+1)
   if(ratio===1)await p.keyboard.press("ArrowRight")
  }
  assert.equal(await p.locator("#folio .iris-social").count(),0)
 }
 await p.goto("http://127.0.0.1:5187/editor.html")
 await p.locator("textarea").fill("Edited")
 await p.getByLabel("Member",{exact:true}).selectOption("1")
 await p.getByLabel("X",{exact:true}).fill("")
 await p.getByText("+ Add member").click()
 await p.getByLabel("Team",{exact:true}).selectOption("advisory")
 await p.getByLabel("Name",{exact:true}).fill("New Member")
 await p.getByLabel("Position",{exact:true}).fill("Advisor")
 await p.locator("input[type=file]").setInputFiles("public/assets/logo.webp")
 await p.waitForSelector(".preview .ready")
 await p.unrouteAll()
 const saving=p.waitForResponse(r=>r.url().endsWith('/__iris_team'))
 await p.getByRole("button",{name:/save all changes/i}).click()
 const response=await saving
 assert.equal(response.status(),200,await response.text())
 const saved=JSON.parse((await readFile(join(team,"roster.js"),"utf8")).split(" = ")[1].split(";\n")[0])
 assert.equal(saved.length,3)
 assert.equal(saved[0].bio,"Edited")
 assert.equal(saved[2].group,"advisory")
 assert.match(saved[2].image,/^\/team\/photos\/[a-f0-9-]+\.webp$/)
 const bytes=await readFile(join(team,"photos",saved[2].image.split("/").pop()))
 assert.equal(bytes.toString("ascii",8,12),"WEBP")
 console.log("Profile tests passed")
}finally{await browser.close();await server.close();await rm(team,{recursive:true,force:true})}
