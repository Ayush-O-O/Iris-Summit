const $=id=>document.getElementById(id),portal=document.body.dataset.portal;
let generation=0;
const feedback=s=>$("message").textContent=s;
async function call(action,body={}){
 const gen=generation;
 const endpoint=portal==="activate"?"/api/staff/activate":portal==="recover"?"/api/staff/recover/"+action:"/api/staff/"+portal+"/"+action;
 const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
 if(gen!==generation)throw Error("Session ended.");
 const d=await r.json();if(!r.ok)throw Error(d.error||"Request failed.");return d;
}
function bind(id,fn){const form=$(id);if(!form)return;form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector("button");button.disabled=true;feedback("");try{await fn(Object.fromEntries(new FormData(form)));form.reset()}catch(e){feedback(e.message)}finally{button.disabled=false}}}
bind("activate",async b=>{if(b.password!==b.confirm)throw Error("Passwords do not match.");delete b.confirm;await call("activate",b);$("activate").hidden=true;$("next").hidden=false;feedback("Account activated.")});
bind("recover-request",async b=>{
 await call("request",b);$("recover-confirm").elements.email.value=b.email;
 feedback("If this address can receive an IRIS recovery email, a fresh code has been requested. Check your inbox and spam. Wait before requesting another.");
 $("recover-confirm").elements.code.focus();
});
bind("recover-confirm",async b=>{
 if(b.password!==b.confirm)throw Error("Passwords do not match.");
 delete b.confirm;await call("confirm",b);
 $("recover-request").hidden=$("recover-confirm").hidden=true;$("next").hidden=false;
 feedback("Password saved.");
});
function showProfile(me){
 $("login").hidden=$("mfa").hidden=true;$("signout").hidden=false;
 if(me.resetRequired){$("password-change").hidden=false;return}
 $("heading").textContent="Your workspace";$("profile").hidden=false;$("name").textContent=me.name;$("designation").textContent=me.designation;$("department").textContent=me.department;if($("referral"))$("referral").textContent=me.referralCode;
}
bind("login",async b=>{const d=await call("login",b);showProfile(d.me||await call("me"))});
if(portal!=="activate"&&portal!=="recover"){const form=$("login");form.hidden=true;call("me").then(showProfile).catch(()=>{form.hidden=false})}
bind("password-change",async b=>{if(b.password!==b.confirm)throw Error("Passwords do not match.");await call("password/change",{password:b.password});await signout()});
async function signout(){try{await call("logout")}finally{generation++;location.reload()}}
if($("signout"))$("signout").onclick=signout;
if($("copy"))$("copy").onclick=async()=>{try{await navigator.clipboard.writeText($("referral").textContent);feedback("Referral code copied.")}catch{feedback("Select and copy your code.")}};
