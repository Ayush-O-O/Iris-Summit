import { mkdtempSync, rmSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
test("owner setup, delegate registration, review and allocation", async () => {
  const root = mkdtempSync(join(tmpdir(), 'iris-')),
    login = randomUUID() + '@example.invalid',
    password = randomUUID(),
    base = 'http://127.0.0.1:4196'
  const child = spawn(process.execPath, ['local.mjs'], {
    env: {
      ...process.env,
      PORT: '4196',
      IRIS_DATA: root,
      IRIS_OWNER: login,
      BREVO_KEY: '',
      IRIS_SENDER: '',
    },
  })
  try {
    await once(child.stdout,'data')
    const headers = {'x-iris':'portal',origin:base}
    async function activate(login) {
      const call=(mode,code)=>fetch(base+'/api/account',{method:'POST',headers,body:JSON.stringify({mode,login,password,code})})
      assert.ok((await call('send')).ok)
      const code=readFileSync(join(root,readdirSync(root).find(x=>x.endsWith('.txt'))),'utf8')
      const r=await call('activate',code)
      assert.ok(r.ok)
      return {...headers,cookie:r.headers.get('set-cookie').split(';')[0]}
    }
    const url=role=>base+'/api/portal?'+new URLSearchParams(role?{event:'prism',role}:{})
    const get=async(headers,role)=> (await fetch(url(role),{headers})).json()
    async function save(headers,role,key,values={}){
      const v=await get(headers,role)
      const body=new FormData()
      body.set('key',key)
      body.set('rev',v.revision)
      body.set('values',JSON.stringify(values))
      const r=await fetch(url(role),{headers,method:'POST',body})
      assert.equal(r.status,200,key+' '+await r.text())
    }
    const action=(v,key)=>JSON.stringify(v).match(new RegExp(key+':[a-f0-9-]+'))[0]
    const email=randomUUID()+'@example.invalid'
    const applicant=await activate(email)
    assert.match((await get(applicant)).error,/IRIS_OWNER/)
    const owner=await activate(login)
    const v=await get(owner)
    assert.equal(v.role,'Founder')
    assert.deepEqual((await get(applicant)).events,[])
    await save(owner,'Founder',action(v,'selfRoles'),{roles:['Finance','Delegate Affairs']})
    await save(owner,'Founder','event',{name:'IRIS Prism',slug:'PRISM',fee:'0',ca:'Closed',status:'Registrations open'})
    assert.deepEqual(await (await fetch(base+'/api/events')).json(),{open:true,upcoming:false})
    assert.equal((await fetch(url('Founder'),{headers:applicant})).status,403)
    assert.equal((await get(applicant)).role,'Visitor')
    await save(applicant,'Visitor','register',{name:'Test applicant',school:'Test',phone:'9876543210',preferences:'Test'})
    async function browserCheck(label) {
      if(!process.env.IRIS_BROWSER) return
      const {chromium}=await import('playwright-core')
      const {default:chrome}=await import('@sparticuz/chromium')
      const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args.filter(x=>!x.includes('disable-web-security'))})
      try {
        const page=await browser.newPage({viewport:{width:390,height:844}})
        page.setDefaultTimeout(25000)
        page.on('pageerror',err=>console.error(err.message))

        await page.goto(base+'/prism')
        await page.getByText('Register for Prism ↗',{exact:true}).waitFor()
        await page.goto(base+'/delegate-portal')
        await page.getByText('Delegate sign in ↗',{exact:true}).click()
        await page.locator('input[name=login]').fill(email)
        await page.locator('input[name=password]').fill(password)
        await page.locator('form button.primary').click()
        await page.getByText(label,{exact:false}).first().waitFor().catch(async e=>{ console.log((await page.locator('body').innerText()).slice(0,900));throw e })
      } finally { await browser.close() }
    }
    await browserCheck('Pending')
    assert.equal((await fetch(base+'/api/capacity',{headers:applicant})).status,403)
    const fin=await get(owner,'Finance')
    await save(owner,'Finance',action(fin.pages.Registrations,'approve'))
    assert.equal((await get(applicant,'Visitor')).role,'Delegate')
    const da='Delegate Affairs'
    await save(owner,da,'committee',{name:'UNSC',seats:'30'})
    const desk=await get(owner,da)
    await save(owner,da,action(desk,'assign'),{committee:action(desk,'editCommittee').split(':')[1],portfolio:'Test seat'})
    assert.deepEqual(await (await fetch(base+'/api/seat-counts')).json(),[{committee:'UNSC',filled:1}])
    const result=await get(applicant)
    assert.match(JSON.stringify(result.pages.Committees),/Test seat/)
    await browserCheck('Delegate dashboard')
    assert.ok(!result.pages.Members && !result.pages.Ledger)
  } finally {
    child.kill()
    await once(child,'exit')
    rmSync(root,{recursive:true,force:true})
  }
})
