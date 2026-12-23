'use strict';
const $=id=>document.getElementById(id);
let signedIn=false,pending=false,expiry,page=0,query='',generation=0,requestID=0;
let logoutPending=Promise.resolve();
const notify=message=>$('notice').textContent=message;
function lock(message=''){
  const hadSession=signedIn||pending;
  signedIn=pending=false;generation++;requestID++;clearTimeout(expiry);
  $('desk').hidden=$('out').hidden=$('mfa').hidden=true;
  $('login').hidden=false;
  $('login').reset();$('mfa').reset();$('search').reset();
  $('mfaSetup').hidden=true;$('mfaQR').removeAttribute('src');$('mfaKey').textContent='';
  $('rows').replaceChildren();$('grid').replaceChildren();
  $('matches').textContent='';$('heading').textContent='Waitlist';
  page=0;query='';notify(message);
  if(hadSession) logoutPending=fetch('/api/admin/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',keepalive:true}).catch(()=>{});

}
$('out').onclick=()=>lock('Signed out on this device.');
window.addEventListener('pagehide',()=>lock());
async function rpc(name,data){
  const version=generation;
  const res=await fetch('/api/admin/'+name,{
    method:'POST',cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data)
  });
  if(version!==generation)throw Error();
  if(res.status===401||res.status===403){lock('Session expired or account not authorised.');throw Error()}
  if(!res.ok)throw Error();
  return res.json();
}
function paintSeats(counts){
  $('grid').replaceChildren();
  Object.entries(counts).forEach(([code,count],i)=>{
    const form=document.createElement('form');
    form.innerHTML='<label></label><input type="number" min="0" max="30" step="1" placeholder="—"><span>/ 30</span><button>Save</button><small role="status"></small>';
    const [label,input,,save,status]=form.children;
    label.textContent=code;label.htmlFor=input.id='seat'+i;
    input.value=count??'';
    const describe=()=>count===null?'Unpublished':count+' filled';
    status.textContent=describe();
    form.onsubmit=async e=>{
      e.preventDefault();
      if(input.validity.badInput)return;
      const next=input.value===''?null:input.valueAsNumber;
      if(next===count){status.textContent=describe();return}
      save.disabled=input.disabled=true;
      status.textContent='Saving…';
      try{
        const changed=await rpc('seats',{code,previous_count:count,new_count:next});
        if(changed===true){count=next;status.textContent='Saved · '+describe()}
        else status.textContent='Count changed elsewhere. Reload before editing.';
      }catch{status.textContent='Save unconfirmed. Reload to check.'}
      finally{save.disabled=input.disabled=false}
    };
    $('grid').append(form);
  });
}
async function load(first=false){
  const id=++requestID;
  const data=await rpc('dashboard',{page_no:page,term:query});
  if(id!==requestID)return;
  if(first)paintSeats(data.counts);
  $('heading').textContent='Waitlist · '+data.total;
  $('rows').replaceChildren();
  for(const person of data.people){
    const row=$('rows').insertRow();
    for(const value of [person.full_name,person.email,'+91 '+person.mobile,
      new Date(person.joined_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})]){
      row.insertCell().textContent=value;
    }
  }
  $('matches').textContent=data.matches?data.matches+' results · Page '+(page+1):'No signups found.';
  $('prev').disabled=page===0;$('next').disabled=(page+1)*20>=data.matches;
}
function tab(list){
  $('people').hidden=!list;$('seating').hidden=list;
  $('seatTab').setAttribute('aria-pressed',String(!list));
  $('listTab').setAttribute('aria-pressed',String(list));
}
async function authCall(path,data){
  const res=await fetch('/api/admin/'+path,{method:'POST',cache:'no-store',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  const body=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(body.error||'Could not confirm your request.');
  return body;
}
$('login').onsubmit=async e=>{
  e.preventDefault();
  const version=generation,button=e.currentTarget.querySelector('button');
  button.disabled=true;notify('Checking access…');
  try{
    await logoutPending;
    const result=await authCall('login',{email:$('email').value.trim(),password:$('password').value});
    if(version!==generation)return;
    pending=true;
    expiry=setTimeout(()=>lock('Authenticator session ended. Please sign in again.'),300000);
    $('login').reset();$('login').hidden=true;$('mfa').hidden=false;
    if(result.qr&&result.qr.startsWith('data:image/')){
      $('mfaQR').src=result.qr;
      $('mfaKey').textContent=result.setupKey||'';
      $('mfaSetup').hidden=false;
    }
    notify('');
  }catch(err){if(version===generation){$('password').value='';notify(err.message||'Sign-in failed.')}}
  finally{button.disabled=false}
};
$('mfaBack').onclick=()=>lock();
$('mfa').onsubmit=async e=>{
  e.preventDefault();
  const version=generation,button=e.currentTarget.querySelector('button');
  button.disabled=true;notify('Verifying code…');
  try{
    await authCall('mfa',{code:$('mfaCode').value});
    if(version!==generation)return;
    pending=false;signedIn=true;
    clearTimeout(expiry);expiry=setTimeout(()=>lock('Session ended. Please sign in again.'),1800000);
    await load(true);
    if(version!==generation)return;
    $('mfa').reset();$('mfaQR').removeAttribute('src');$('mfaKey').textContent='';$('mfaSetup').hidden=true;
    $('mfa').hidden=$('login').hidden=true;
    $('desk').hidden=$('out').hidden=false;tab(false);notify('');
  }catch(err){
    if(version===generation){$('mfaCode').value='';if(signedIn)lock('Could not open the workspace. Sign in again.');else notify(err.message||'Verification failed.')}
  }finally{button.disabled=false}
};
function refresh(){
  notify('');
  load().catch(()=>{if(signedIn)notify('Could not refresh. Try searching again.')});
}
$('seatTab').onclick=()=>tab(false);
$('listTab').onclick=()=>{tab(true);refresh()};
$('search').onsubmit=e=>{e.preventDefault();query=$('term').value.trim();page=0;refresh()};
$('prev').onclick=()=>{page=Math.max(0,page-1);refresh()};
$('next').onclick=()=>{page++;refresh()};
