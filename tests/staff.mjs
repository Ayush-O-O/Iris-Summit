import {fileURLToPath} from 'node:url';import {readFile} from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';import chrome from '@sparticuz/chromium';
const browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args});
const root=fileURLToPath(new URL('..',import.meta.url)),previous=process.env.IRIS_SITE_ROOT||path.resolve(root,'../IRIS-Summit-v11');const me={id:'00000000-0000-4000-8000-000000000001',name:'Secretariat administrator',department:'Secretariat',role:'owner',today:'2026-12-23'};
const members=[me,{id:'00000000-0000-4000-8000-000000000002',name:'Demo member',department:'Delegate Affairs',role:'staff',enabled:true,credentialStatus:'normal'}].map(x=>({...x,enabled:true}));
const tasks=[{id:'t1',title:'Prepare the delegate briefing',assignee:members[1].id,assignee_name:members[1].name,priority:'high',status:'open',notes:'Review draft',due_date:'2026-12-26',version:1},{id:'t2',title:'Confirm committee materials',assignee:members[1].id,assignee_name:members[1].name,priority:'normal',status:'working',notes:'',due_date:'2026-12-28',version:1},{id:'t3',title:'Prepare secretariat checklist',assignee:me.id,assignee_name:me.name,priority:'normal',status:'done',notes:'Ready',due_date:null,version:1}];let logs=[{name:me.name,member:me.id,work_date:'2026-12-23',hours:3.5,note:'Planning'}],attendance=[];let saved=false,exported=false,authenticated=false,requests=0,ca=false;
const mock=`export function createClient(){const session={access_token:"test",expires_at:Math.floor(Date.now()/1000)+3600};return {auth:{signInWithPassword:async()=>({data:{session}}),signOut:async()=>({}),getSession:async()=>({data:{session}}),mfa:{listFactors:async()=>({data:{totp:[{status:"verified",id:"factor"}]}}),challengeAndVerify:async()=>({data:session})}}}}`;
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});const failures=[];await page.addInitScript(()=>{window.EventSource=class extends EventTarget{constructor(){super();window.testStream=this}close(){}}});page.on('pageerror',e=>failures.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url()),p=url.pathname;
  if(p.includes('/api/staff/')){
   const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"authorization, apikey, content-type"};
   if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   const b=route.request().postDataJSON()||{},op=p.split('/api/staff/')[1];let out={};
   if(op==='login')authenticated=true;
   if(op==='logout')authenticated=false;
   if(op==='snapshot'||op==='login'){
    requests++;
    if(!authenticated)return route.fulfill({status:401,json:{error:'Sign in'},headers:cors});
    const snapshot=ca?{me:{...members[1],division:'ca',designation:'Campus Ambassador',today:me.today,referralCode:'IRIS-CA-DEMO'},tasks:tasks.filter(t=>t.assignee===members[1].id)}:{me,members,tasks,logs,attendance};
    out=op==='login'?{ok:true,snapshot}:snapshot;
   }
   if(op==='me')out=me;if(op==='members')out=members;if(op==='tasks')out=tasks.filter(t=>Object.keys(b).every(k=>t[k]===b[k]));
   if(op==='logs')out=logs;if(op==='attendance')out=attendance;
   if(op==='tasks/update'){saved=true;out=Object.assign(tasks.find(t=>t.id===b.id),b,{version:2})}
   if(op==='logs/save'){logs=[{name:me.name,member:me.id,work_date:b.workDate,hours:b.hours,note:b.note}]}
   if(op==='export'){exported=true;return route.fulfill({body:'test',headers:{...cors,"Content-Type":"text/csv"}})}
   return route.fulfill({json:out,headers:cors});
  }
  if(p==='/staff')return route.fulfill({body:JSON.parse(await readFile('app/staff/screen.json','utf8')),contentType:'text/html'});
  const rel=p.slice(1),file=path.join(root,'public',rel);
  const contentType=rel.endsWith('.js')?'application/javascript':rel.endsWith('.css')?'text/css':rel.endsWith('.webp')?'image/webp':'text/html';
  try{return route.fulfill({body:await readFile(file),contentType})}catch{return route.fulfill({status:404,body:''})}
 });
 await page.goto('https://iris.test/staff');
 await page.locator('#login input[name=email]').fill('test@example.com');await page.locator('#login input[name=password]').fill('test');await page.locator('#login button').click();
 await page.waitForFunction(()=>document.querySelector('#metric-open').textContent==='1');
 await page.reload();await page.locator('#workspace').waitFor();assert.equal(await page.locator('#login').isVisible(),false);
 const before=requests;await page.locator('[data-view=tasks]').click();await page.locator('[data-view=overview]').click();assert.equal(requests,before);
 tasks.push({id:'new',title:'New incoming assignment',assignee:me.id,assignee_name:me.name,priority:'normal',status:'open',notes:'',due_date:null,version:1});
 await page.evaluate(()=>window.testStream.dispatchEvent(new Event('changed')));await page.getByText('New incoming assignment',{exact:true}).waitFor();
 await page.screenshot({path:'/tmp/iris-staff-desktop.png'});
 await page.locator('[data-view=tasks]').click();await page.locator('#task-list').getByText('Prepare the delegate briefing',{exact:true}).waitFor();const card=page.locator('.task').filter({hasText:'Prepare the delegate briefing'});await card.locator('textarea').fill('Updated notes');await card.locator('select').selectOption('working');await card.locator('button[type=submit]').click();await page.waitForFunction(()=>document.querySelectorAll('.lane')[1].textContent.includes('Prepare the delegate briefing'));assert.ok(saved);
 await page.locator('[data-view=logs]').click();await page.locator('#log-form input[name=hours]').fill('2.5');await page.locator('#log-form textarea').fill('Test log');await page.locator('#log-form button').click();await page.getByText('Test log',{exact:true}).waitFor();
 await page.locator('[data-view=export]').click();await page.locator('#export-form select[name=format]').selectOption('csv');const download=page.waitForEvent('download');await page.locator('#export-form button').click();await download;assert.ok(exported);
 await page.setViewportSize({width:375,height:850});for(const module of ['overview','tasks','logs','attendance','members','export']){await page.locator('[data-view='+module+']').click();await page.waitForTimeout(120);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=375),module+' overflow');if(module==='overview')await page.screenshot({path:'/tmp/iris-staff-mobile.png'})}
 ca=true;await page.reload();await page.getByText('Ambassador overview',{exact:true}).waitFor();assert.equal(await page.locator('[data-view=members]').isVisible(),false);assert.equal(await page.locator('[data-view=logs]').isVisible(),false);await page.getByText('IRIS-CA-DEMO',{exact:true}).waitFor();
 assert.deepEqual(failures,[]);console.log('PASS: mock password sign-in, reload persistence, cached navigation, event-driven refresh, role-scoped CA, task editing, hours, CSV and mobile views');
}finally{await browser.close()}
