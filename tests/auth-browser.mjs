import {createServer} from 'node:http'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import chrome from '@sparticuz/chromium'
import {chromium} from 'playwright-core'
const email='member@example.invalid',origin='http://127.0.0.1:3482'
const user={id:crypto.randomUUID(),email,email_confirmed_at:new Date().toISOString(),user_metadata:{role:'Founder'}}
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
const access=[encode({alg:'HS256',typ:'JWT'}),encode({sub:user.id,exp:Math.floor(Date.now()/1000)+3600}),encode('test-only')].join('.')
const session={access_token:access,refresh_token:crypto.randomUUID(),token_type:'bearer',expires_in:3600,user}
let founder=false,invited=null
let sent=false,changed=false,signedOut=false
const mock=createServer(async (req,res)=>{
 const path=new URL(req.url,origin).pathname
 let text=''
 for await(const chunk of req)text+=chunk
 const body=JSON.parse(text||'{}')
 function send(value,status=200){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 if(path==='/auth/v1/otp'){sent=body.email===email;return send({})}
 if(path==='/auth/v1/verify')return sent&&body.token==='123456'?send(session):send({message:'invalid'},400)
 if(path==='/auth/v1/token')return body.password==='Fixture-pass-1'?send(session):send({message:'invalid'},400)
 if(req.headers.authorization==='Bearer '+access){
   if(path==='/auth/v1/user'){
    if(req.method==='PUT')changed=body.password==='Fixture-pass-1'
    return send(user)
   }
   if(path==='/auth/v1/logout'){signedOut=true;return send({},204)}
 }
 if(path.endsWith('/iris_v4_revision'))return send(1)
 if(path.endsWith('/iris_v4_commit')){
   invited=body.changes.find(x=>x.kind==='Invitation')
   return send(true)
 }
 if(path.endsWith('/iris_v4_scope')&&body.subject_id===user.id)
  return send({rev:1,rows:[{id:'u',identity:user.id,email,name:'Example',status:'Active',kind:'User'},
   {id:'p',name:'Prism',kind:'Event',status:'Draft'},...(founder?[{id:'m',e:'p',kind:'Member',user:'u',status:'Active',roles:['Founder']}]:[])]})
 send({message:'unknown mock route'},401)
})
mock.listen(0,'127.0.0.1')
await once(mock,'listening')
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','dev','--webpack','-H','127.0.0.1','-p','3482'],{
 env:{PATH:process.env.PATH,HOME:process.env.HOME,NEXT_TELEMETRY_DISABLED:'1',IRIS_AUTH_STAGE:'isolated',
 APP_ORIGIN:origin,SUPABASE_URL:'http://127.0.0.1:'+mock.address().port,SUPABASE_SECRET_KEY:'fake-server',SUPABASE_PUBLISHABLE_KEY:'fake-client',
 UPSTASH_REDIS_REST_URL:'',KV_REST_API_URL:'',IRIS_CACHE_EPOCH:''},stdio:'inherit'})
let browser
try{
 for(let i=0;i<90;i++){
  if(server.exitCode!==null)throw Error('dev server exited')
  if(await fetch(origin+'/portal').catch(()=>null))break
  await new Promise(r=>setTimeout(r,400))
 }
 browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args.filter(a=>a!=="--disable-web-security" && a!=="--disable-site-isolation-trials")})
 const page=await browser.newPage()
 page.setDefaultTimeout(20000)
 page.on('pageerror',err=>console.error(err.message))
 page.on('response',async r=>{if(r.url().includes('/api/account')&&!r.ok())console.log('response',r.status(),await r.text())})
 await page.goto(origin+'/portal/index.html?from=invite')
 assert.equal(page.url(),origin+'/portal?from=invite')
 await page.goto(origin+'/portal')
 const field=name=>page.locator('input[name="'+name+'"]')
 const submit=()=>page.locator('form button.primary').click()
 const role=()=>page.locator('.crumb').filter({hasText:'Visitor'}).waitFor()
 const out=async()=>{
  await page.getByLabel('Profile and roles').click()
  await page.getByText('Sign out',{exact:true}).click()
  await field('login').waitFor()
  assert(signedOut)
  assert.equal((await page.request.get(origin+'/api/portal')).status(),401)
 }
 await page.getByRole('button',{name:'Activate',exact:true}).click()
 await field('login').fill(email)
 await page.getByText('Send or resend code').click()
 await page.getByText(/Enter the code from your email/).waitFor()
 await field('code').fill('123456')
 await field('password').fill('Fixture-pass-1')
 await submit()
 await role()
 assert(changed)
 const cookies=await page.context().cookies()
 assert(cookies.some(c=>c.name==='iris-stage'&&c.httpOnly))
 await page.reload()
 await role()
 assert.equal((await page.request.get(origin+'/api/portal?event=p&role=Founder')).status(),403)
 await out()
 await field('login').fill(email)
 await field('password').fill('Fixture-pass-1')
 await submit()
 await role()
 founder=true
 await page.reload()
 await page.locator('.crumb').filter({hasText:'Founder'}).waitFor()
 const unchanged=page.waitForResponse(r=>r.url().includes('/api/portal?event=p')&&r.status()===204)
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
 await unchanged
 await page.locator('.crumb').filter({hasText:'Founder'}).waitFor()
 console.log('PASS unchanged focus check returns 204 with dashboard intact')
 await page.getByText('Members',{exact:true}).first().click()
 await page.getByRole('button',{name:'Add member',exact:true}).click()
 await field('name').fill('Fixture Member')
 await field('email').fill('test@example.invalid')
 const roles=['Advisor I','Technical & Digital Operations']
 for(const name of roles)await page.getByRole('checkbox',{name,exact:true}).check()
 for (const headers of [{origin:'https://other.example.invalid','x-iris':'portal'},{origin}]) {
   const denied=await page.request.post(origin+'/api/portal?event=p&role=Founder',{headers,data:{}})
   assert.equal(denied.status(),403)
   assert.equal(invited,null)
 }
 const posted=page.waitForResponse(r=>r.url().includes('/api/portal?')&&r.request().method()==='POST')
 await page.locator('dialog button.primary').click()
 const res=await posted
 assert.equal(res.status(),200,await res.text())
 assert.deepEqual(invited.roles,roles)
 console.log('PASS two-role Founder invite')
 await out()
 console.log('PASS activation, password update, HttpOnly session, refresh, role isolation, sign-in and logout with mock Supabase')
} finally {
 await browser?.close()
 server.kill('SIGTERM')
 mock.closeAllConnections()
 mock.close()
}
