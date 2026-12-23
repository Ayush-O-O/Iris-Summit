'use strict';
const $=id=>document.getElementById(id);
let token='',expiry,page=0,query='',generation=0,requestID=0;
const base=IRIS_URL.replace(/\/$/,'');
const notify=message=>$('notice').textContent=message;
function lock(message=''){
  const old=token;
  token=''; generation++;requestID++;clearTimeout(expiry);
  $('desk').hidden=$('out').hidden=true;
  $('login').hidden=false;
  $('login').reset();$('search').reset();
  $('rows').replaceChildren();$('grid').replaceChildren();
  $('matches').textContent='';$('heading').textContent='Waitlist';
  page=0;query='';notify(message);
  if(old) fetch(base+'/auth/v1/logout?scope=local',{method:'POST',
    headers:{apikey:IRIS_KEY,Authorization:'Bearer '+old},keepalive:true}).catch(()=>{});
}
$('out').onclick=()=>lock('Signed out on this device.');
window.addEventListener('pagehide',()=>lock());
async function rpc(name,data){
  const version=generation;
  const res=await fetch(IRIS_API+'/rpc/iris_admin_'+name,{
    method:'POST',cache:'no-store',
    headers:{apikey:IRIS_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},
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
$('login').onsubmit=async e=>{
  e.preventDefault();
  if(!IRIS_READY)return notify('Check config.js.');
  const version=generation;
  const button=e.currentTarget.querySelector('button');
  button.disabled=true;notify('Checking access…');
  try{
    const res=await fetch(base+'/auth/v1/token?grant_type=password',{
      method:'POST',headers:{apikey:IRIS_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({email:$('email').value.trim(),password:$('password').value})
    });
    if(!res.ok)throw Error();
    const session=await res.json();
    if(version!==generation)return;
    token=session.access_token;
    expiry=setTimeout(()=>lock('Session ended. Please sign in again.'),Math.min(session.expires_in-10,1800)*1000);
    await load(true);
    if(version!==generation)return;
    $('login').reset();$('login').hidden=true;
    $('desk').hidden=$('out').hidden=false;tab(false);notify('');
  }catch{if(version===generation)lock('Sign-in failed. Check your IRIS account and connection.')}
  finally{button.disabled=false}
};
function refresh(){
  notify('');
  load().catch(()=>{if(token)notify('Could not refresh. Try searching again.')});
}
$('seatTab').onclick=()=>tab(false);
$('listTab').onclick=()=>{tab(true);refresh()};
$('search').onsubmit=e=>{e.preventDefault();query=$('term').value.trim();page=0;refresh()};
$('prev').onclick=()=>{page=Math.max(0,page-1);refresh()};
$('next').onclick=()=>{page++;refresh()};
