const $=id=>document.getElementById(id),portal=document.body.dataset.portal;
let generation=0;
const feedback=s=>$("message").textContent=s;
async function call(action,body={}){
 const gen=generation;
 const endpoint=portal==="activate"?"/api/staff/activate":"/api/staff/"+portal+"/"+action;
 const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"});
 if(gen!==generation)throw Error("Session ended.");
 const d=await r.json();if(!r.ok)throw Error(d.error||"Request failed.");return d;
}
function bind(id,fn){const form=$(id);if(!form)return;form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector("button");button.disabled=true;feedback("");try{await fn(Object.fromEntries(new FormData(form)));form.reset()}catch(e){feedback(e.message)}finally{button.disabled=false}}}
bind("activate",async b=>{if(b.password!==b.confirm)throw Error("Passwords do not match.");delete b.confirm;await call("activate",b);$("activate").hidden=true;$("next").hidden=false;feedback("Account activated.")});
bind("login",async b=>{const d=await call("login",b);$("login").hidden=true;$("mfa").hidden=false;if(d.qr){$("enroll").hidden=false;$("qr").src=d.qr;$("setup-key").textContent=d.setupKey}});
bind("mfa",async b=>{await call("mfa",b);const me=await call("me");$("mfa").hidden=true;$("qr").removeAttribute("src");$("setup-key").textContent="";$("signout").hidden=false;if(me.resetRequired){$("password-change").hidden=false;return}$("heading").textContent="Your workspace";$("profile").hidden=false;$("name").textContent=me.name;$("designation").textContent=me.designation;$("department").textContent=me.department;if($("referral"))$("referral").textContent=me.referralCode});
bind("password-change",async b=>{if(b.password!==b.confirm)throw Error("Passwords do not match.");await call("password/change",{password:b.password});await signout()});
async function signout(){try{await call("logout")}finally{generation++;location.reload()}}
if($("signout"))$("signout").onclick=signout;
if($("copy"))$("copy").onclick=async()=>{try{await navigator.clipboard.writeText($("referral").textContent);feedback("Referral code copied.")}catch{feedback("Select and copy your code.")}};
