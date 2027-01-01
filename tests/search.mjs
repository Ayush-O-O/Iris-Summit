// Run after npm run build:cf
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright-core'
import {pages,publicOrigin} from '../cloudflare/public-pages.mjs'
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args})
try{
 const errors=[]

  const p=await browser.newPage({viewport:{width:375,height:850},reducedMotion:'reduce'})
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>errors.push([p.url(),e.message.slice(0,180)]))
  p.on('console',m=>{if(m.type()==='error')errors.push([p.url(),m.text().slice(0,140)])})
  await p.route('**/*',async route=>{
   const path=new URL(route.request().url()).pathname
   if(path==='/api/contributions')return route.fulfill({json:{open:false}})
   if(path==='/api/seat-counts')return route.fulfill({json:[{committee:'AIPPM',filled:3}]})
   const file=pages[path]?.[0]
   return route.fulfill({path:'dist/'+(file?file+'.html':path.slice(1))})
  })
  for(const width of [375,1366]){
  await p.setViewportSize({width,height:850})
  for(const [path,[file,title]] of Object.entries(pages)){
   console.log(width,path)
   const html=await readFile('dist/'+file+'.html','utf8')
   assert.ok(html.includes('<main')&&html.includes('<h1')&&html.includes('href="/prism"'),path)
   const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])
   assert.equal(schema['@graph'].find(n=>n['@id'].endsWith('#page')).url,publicOrigin+path)
   const sites=schema['@graph'].filter(n=>n['@type']==='WebSite')
   assert.equal(sites.length,path==='/'?1:0)
   if(path==='/'){
    assert.equal(sites[0].url,publicOrigin+'/')
    assert.equal(sites[0].name,'IRIS Summit')
    assert.equal(sites[0].inLanguage,'en')
    assert.deepEqual(sites[0].alternateName,['IRIS MUN',new URL(publicOrigin).hostname])
    assert.ok(!JSON.stringify(schema).includes('SearchAction'))
   }
   await p.goto(publicOrigin+path+(path==='/committees'?'#AIPPM':''))
   await p.waitForLoadState('load')
   assert.equal(await p.title(),title)
   const emblems=p.locator('img[src="/assets/logo.webp"]')
   assert.ok(await emblems.evaluateAll(images=>images.every(img=>img.alt.trim().length>0)),path+' emblem alt text')
   assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),publicOrigin+path)
   assert.equal(await p.locator('h1').count(),1)
   if(path==='/committees'){
    await p.getByText('All India Political Parties Meet',{exact:true}).first().waitFor()
    await p.getByText(/Check live seat matrix/).click()
    await p.getByText(/3 of 30 seats filled/).waitFor()
    await p.keyboard.press('Escape')
   }
   if(path==='/campus-ambassador')await p.locator('.ca-portraits').waitFor()
   if(path==='/prism'){
    await p.locator('a[href="#interest"]').first().click()
    assert.equal(new URL(p.url()).hash,'#interest')
   }
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   if(overflow>1)errors.push([path,width,overflow])
  }

 }
 assert.deepEqual(errors,[])
 console.log('Public HTML, schema, links, layout and interactions passed')
} finally{await browser.close()}
