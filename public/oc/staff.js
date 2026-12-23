const $=id=>document.getElementById(id);
const state={session:null,me:null,members:[],tasks:[],logs:[],attendance:[],view:"overview",factor:null,generation:0,load:0,timeout:null,edit:null,reset:null};
const labels={owner:"Secretariat administrator",head:"Department head",staff:"OC staff",open:"Open",working:"In progress",done:"Completed"};
const isHead=()=>state.me&&state.me.role!=="staff";
const isOwner=()=>state.me?.role==="owner";
const permittedMembers=()=>state.members.filter(m=>!["ca","eb"].includes(m.division)&&m.enabled&&(isHead()||m.id===state.me?.id));
const el=(tag,text="",cls="")=>{const x=document.createElement(tag);x.textContent=String(text??"");if(cls)x.className=cls;return x};
const data=form=>Object.fromEntries(new FormData(form));
function dayAgo(n){const d=new Date(state.me.today+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10)}
function formatDate(d){return d?new Date(d+"T12:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}):"—"}
const report=(message="")=>{$("notice").textContent=message};
const authReport=(message="")=>{$("auth-message").textContent=message};
function showLogin(message=""){
 state.generation++;state.load++;const old=state.session;
 clearTimeout(state.timeout);Object.assign(state,{session:null,me:null,members:[],tasks:[],logs:[],attendance:[],view:"overview",factor:null,edit:null,reset:null});
 $("workspace").hidden=$("signout").hidden=true;$("login-view").hidden=false;
 $("login").hidden=false;$("mfa").hidden=$("enroll").hidden=$("password-change").hidden=true;
 $("qr").removeAttribute("src");$("setup-key").textContent="";
 for(const form of document.querySelectorAll("form"))form.reset();
 for(const id of ["member-rows","task-list","upcoming","activity","log-rows","attendance-rows","assignee-filter","task-assignee","attendance-member","departments"])$(id).replaceChildren();
 for(const id of ["member-name","member-role","avatar","scope","welcome","metric-open","metric-working","metric-done","metric-hours","logged-hours"])$(id).textContent="";
 for(const d of document.querySelectorAll("dialog[open]"))d.close();
 $("temp-password").value="";$("temp-credential").hidden=true;$("reset-copy").textContent="";$("reset-message").textContent="";report("");
 $("connection").textContent="Private workspace";authReport(message);
 if(old)fetch("/api/staff/logout",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}",keepalive:true}).catch(()=>{});
}
function setSession(s){state.session=s;clearTimeout(state.timeout);const ms=Math.min(30*60*1000,Math.max(0,s.expires_at*1000-Date.now()-5000));state.timeout=setTimeout(()=>showLogin("Session ended. Sign in again."),ms)}
async function api(path,payload={},file=false){
 if(!state.session&&path!=="login")throw new Error("Sign in again.");
 const generation=state.generation;
 const res=await fetch("/api/staff/"+path,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 if(generation!==state.generation)throw new Error("Session ended.");
 if(res.status===401&&path!=="login"){showLogin("Session expired. Sign in again.");throw new Error("Sign in again.")}
 if(!res.ok){const err=await res.json().catch(()=>({}));throw new Error(err.error||"Request failed. Try again.")}
 const output=file?await res.blob():await res.json();
 if(generation!==state.generation)throw new Error("Session ended.");
 return output
}
function bind(form,handler,feedback=report){
 form.addEventListener("submit",async e=>{e.preventDefault();if(form.dataset.busy)return;const gen=state.generation;const buttons=[...form.querySelectorAll("button[type=submit],button:not([type])")];
 form.dataset.busy="1";buttons.forEach(b=>b.disabled=true);feedback("");
 try{await handler(data(form))}catch(e){if(gen===state.generation)feedback(e.message||"Please retry.")}finally{delete form.dataset.busy;buttons.forEach(b=>b.disabled=false)}
 });
}
async function unlock(){
 const me=await api("me");state.me=me;
 $("qr").removeAttribute("src");$("setup-key").textContent="";$("mfa").hidden=$("enroll").hidden=$("login").hidden=true;
 if(me.resetRequired){$("password-change").hidden=false;authReport("");return}
 $("member-name").textContent=me.name;$("member-role").textContent=(me.designation||labels[me.role])+" · "+me.department;
 $("avatar").textContent=me.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("");
 $("scope").textContent=isOwner()?"All departments":isHead()?me.department+" department":"My assignments";
 $("work-date").textContent=formatDate(me.today)+" · IST";
 $("welcome").textContent="Welcome, "+me.name.split(" ")[0]+".";
 $("secretariat-link").hidden=!isOwner();$("new-task").hidden=!isHead();$("add-member").hidden=!isOwner();$("attendance-form").hidden=!isHead();
 for(const id of ["log-form","attendance-form"]){const date=$(id).elements.workDate;date.min=dayAgo(6);date.max=me.today;date.value=me.today}
 $("export-form").elements.from.value=dayAgo(6);$("export-form").elements.to.value=me.today;$("export-form").elements.to.max=me.today;
 $("login-view").hidden=true;$("workspace").hidden=$("signout").hidden=false;$("connection").textContent="Authenticated";openView("overview",false);await refresh();
}
bind($("login"),async b=>{
 authReport("Checking credentials…");
 const result=await api("login",{email:b.email.trim(),password:b.password});
 $("login").reset();setSession({expires_at:Date.now()/1000+300});
 if(result.qr){$("qr").src=result.qr;$("setup-key").textContent=result.setupKey;$("enroll").hidden=false}
 $("login").hidden=true;$("mfa").hidden=false;authReport("");
},authReport);
bind($("mfa"),async b=>{
 await api("mfa",{code:b.code});$("mfa").reset();setSession({expires_at:Date.now()/1000+1800});
 try{await unlock()}catch{showLogin("Account not authorised for staff access, or service unavailable. Contact the Secretariat.")}
},authReport);
bind($("password-change"),async b=>{if(b.password!==b.confirm)throw Error("Passwords do not match.");await api("password/change",{password:b.password});showLogin("Password changed. Sign in with your new password.")},authReport);
$("back").onclick=()=>showLogin();$("signout").onclick=()=>showLogin("Signed out on this device.");
window.addEventListener("pagehide",()=>showLogin());
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&state.session&&state.session.expires_at<=Date.now()/1000)showLogin("Session expired.")});
const pageTitles={overview:"Staff overview",tasks:"Task board",logs:"Work logs",attendance:"Attendance",members:"Team directory",export:"Data export"};
function openView(view,reload=true){state.view=view;for(const v of Object.keys(pageTitles))$(v).hidden=v!==view;document.querySelectorAll("[data-view]").forEach(b=>{if(b.dataset.view===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});$("page-title").textContent=pageTitles[view];$("page-kicker").textContent=view==="overview"?"Operations dashboard":state.me.department+" / Operations";report();if(reload)refresh().catch(e=>report(e.message))}
document.querySelectorAll("[data-view],[data-jump]").forEach(b=>b.onclick=()=>openView(b.dataset.view||b.dataset.jump));
$("refresh").onclick=()=>refresh().catch(e=>report(e.message));
function filters(){return Object.fromEntries(Object.entries(data($("task-filters"))).filter(([,v])=>v))}
async function refresh(){
 if(!state.me)return;
 const gen=state.generation,seq=++state.load,view=state.view;report("Loading records…");
 try{
 const members=await api("members");
 if(gen!==state.generation||seq!==state.load)return;state.members=members;paintOptions();
 const requests=view==="tasks"?[["tasks",filters()]]:view==="overview"?[["tasks",{}],["logs",{}]]:view==="logs"?[["logs",{}]]:view==="attendance"?[["attendance",{}]]:[];
 const results=await Promise.all(requests.map(async ([path,p])=>[path,await api(path,p)]));
 if(gen!==state.generation||seq!==state.load)return;
 for(const [key,items] of results)state[key]=items;
 if(view==="overview")paintOverview();if(view==="tasks")paintTasks();if(view==="logs")paintLogs();if(view==="attendance")paintAttendance();if(view==="members")paintMembers();
 report("");
 }catch(e){if(gen===state.generation&&seq===state.load)report(e.message)}
}
function options(select,items,all=false){const prev=select.value;select.replaceChildren();if(all)select.append(new Option("All permitted",""));for(const m of items)select.append(new Option(m.name+" · "+m.department,m.id));if([...select.options].some(o=>o.value===prev))select.value=prev}
function paintOptions(){const list=permittedMembers();options($("task-assignee"),list);options($("attendance-member"),list);options($("assignee-filter"),list,true);$("departments").replaceChildren(...[...new Set(state.members.map(m=>m.department))].map(d=>new Option(d,d)))}
function empty(parent,message){parent.append(el("p",message,"empty"))}
const badge=(value)=>el("span",labels[value]||value,"pill "+value);
function paintOverview(){
 const t=state.tasks,hrs=state.logs.reduce((sum,l)=>sum+Number(l.hours),0);
 for(const [k,v] of [["open",t.filter(x=>x.status==="open").length],["working",t.filter(x=>x.status==="working").length],["done",t.filter(x=>x.status==="done").length],["hours",hrs]])$("metric-"+k).textContent=String(v);
 const box=$("upcoming");box.replaceChildren();const upcoming=t.filter(x=>x.status!=="done").sort((a,b)=>(a.due_date||"9999").localeCompare(b.due_date||"9999")).slice(0,5);
 if(!upcoming.length)empty(box,"No outstanding assignments.");
 for(const task of upcoming){const row=el("div","","preview-row"),left=el("div");left.append(el("strong",task.title),el("small",task.assignee_name+" · "+(task.due_date?formatDate(task.due_date):"No due date")));row.append(left,badge(task.priority));box.append(row)}
 const activity=$("activity");activity.replaceChildren();const days=Array.from({length:7},(_,i)=>dayAgo(6-i)),counts=days.map(day=>state.logs.filter(l=>l.work_date===day).reduce((s,l)=>s+Number(l.hours),0));const max=Math.max(1,...counts);
 days.forEach((day,i)=>{const row=el("div","","activity-row"),progress=document.createElement("progress");progress.max=max;progress.value=counts[i];progress.setAttribute("aria-label",formatDate(day));row.append(el("span",formatDate(day).slice(0,-5)),progress,el("span",counts[i]+" h"));activity.append(row)});
}
bind($("task-filters"),()=>refresh());
function paintTasks(){
 const board=$("task-list");board.replaceChildren();
 for(const key of ["open","working","done"]){
  const tasks=state.tasks.filter(t=>t.status===key),lane=el("section","","lane"),head=el("h3",labels[key]);head.append(el("span",tasks.length));lane.append(head);
  if(!tasks.length)empty(lane,"No tasks.");
  for(const task of tasks){
   const card=el("article","","task");card.append(badge(task.priority),el("h3",task.title),el("small",task.assignee_name),el("small","Due "+formatDate(task.due_date)));
   if(isHead()){const edit=el("button","Edit assignment ↗","text-button");edit.type="button";edit.onclick=()=>openTask(task);card.append(edit)}
   const form=document.createElement("form"),label=el("label","Status"),sel=document.createElement("select");sel.name="status";for(const v of ["open","working","done"])sel.append(new Option(labels[v],v));sel.value=task.status;label.append(sel);
   const ln=el("label","Progress notes"),notes=document.createElement("textarea");notes.name="notes";notes.rows=3;notes.maxLength=2000;notes.value=task.notes;ln.append(notes);
   const btn=el("button","Save progress","button outline");btn.type="submit";const msg=el("small");msg.setAttribute("role","status");form.append(label,ln,btn,msg);
   bind(form,async b=>{await api("tasks/update",{...b,id:task.id,version:task.version});await refresh()},s=>msg.textContent=s);
   card.append(form);lane.append(card);
  }
  board.append(lane);
 }
}
function openTask(task=null){state.edit=task;const form=$("task-form");form.reset();$("task-dialog-title").textContent=task?"Edit assignment":"Assign task";form.querySelector(".message").textContent="";paintOptions();if(task)for(const k of ["title","assignee","priority","notes","dueDate"])form.elements[k].value=k==="dueDate"?task.due_date||"":task[k];$("task-dialog").showModal()}
$("new-task").onclick=()=>openTask();
bind($("task-form"),async b=>{b.dueDate=b.dueDate||null;await api(state.edit?"tasks/update":"tasks/create",state.edit?{...b,id:state.edit.id,version:state.edit.version}:b);$("task-dialog").close();state.edit=null;await refresh()},s=>$("task-form").querySelector(".message").textContent=s);
function rows(id,items,paint,columns){const tbody=$(id);tbody.replaceChildren();if(!items.length){const tr=tbody.insertRow(),td=tr.insertCell();td.colSpan=columns;td.textContent="No records yet.";td.className="empty"}else for(const item of items){const tr=tbody.insertRow();for(const value of paint(item)){const cell=tr.insertCell();if(value instanceof Node)cell.append(value);else cell.textContent=value??"—"}}}
function paintLogs(){rows("log-rows",state.logs,l=>[l.name,formatDate(l.work_date),l.hours,l.note||"—"],4);$("logged-hours").textContent=state.logs.reduce((s,l)=>s+Number(l.hours),0)+" hours total"}
bind($("log-form"),async b=>{await api("logs/save",{...b,hours:Number(b.hours)});await refresh();report("Work log saved.")});
function paintAttendance(){rows("attendance-rows",state.attendance,a=>[a.name,a.department,formatDate(a.work_date),badge(a.state)],4)}
bind($("attendance-form"),async b=>{await api("attendance/save",b);await refresh();report("Attendance saved.")});
function paintMembers(){rows("member-rows",state.members,m=>{
 const controls=el("div","","inline-controls");
 if(m.id!==state.me.id&&m.role!=="owner"&&(isOwner()||(isHead()&&m.role==="staff"&&m.department===state.me.department))&&m.enabled){const b=el("button","Reset password","text-button");b.onclick=()=>openReset(m);controls.append(b)}
 if(isOwner()&&m.role!=="owner"){const b=el("button",m.enabled?"Disable":"Enable","text-button");b.onclick=async()=>{if(!confirm((m.enabled?"Disable ":"Enable ")+m.name+"'s staff access?"))return;b.disabled=true;try{await api("members/toggle",{id:m.id,enabled:!m.enabled});await refresh()}catch(e){report(e.message);b.disabled=false}};controls.append(b)}
 if(!controls.children.length)controls.textContent="—";
 const access=!m.enabled?"Disabled":m.credentialStatus==="resetting"?"Reset in progress":m.credentialStatus==="change_required"?"Password change required":"Active";
 return [m.name,m.department,m.designation||labels[m.role],access,controls]
},5)}
const designations={secretariat:["Founder","President","Secretary General","Director General"],advisory:["Chief Advisor","Advisor"],usg:["USG"],eb:["Chair","Co-Chair"],ca:["Campus Ambassador"]};
const fixedDepartment={secretariat:"Secretariat",advisory:"Advisory Board",ca:"Campus Ambassadors"};
const accessCopy={secretariat:"OC workspace only. Admin access requires a separate privileged grant.",advisory:"OC workspace: own tasks and work records.",usg:"OC workspace: assigned department only.",eb:"Executive Board portal: assigned committee only.",ca:"Ambassador portal: own profile and referral code."};
function memberDivision(){
 const f=$("member-form"),d=f.elements.division.value;
 $("member-designation").replaceChildren(...designations[d].map(v=>new Option(v,v)));
 f.elements.department.value=fixedDepartment[d]||"";f.elements.department.readOnly=!!fixedDepartment[d];
 $("member-access").textContent=accessCopy[d];
}
$("member-division").onchange=memberDivision;
$("add-member").onclick=()=>{$("member-form").reset();memberDivision();$("member-form").querySelector(".message").textContent="";$("member-dialog").showModal()};
bind($("member-form"),async b=>{const result=await api("members/add",{...b,invite:b.invite==="true"});$("member-dialog").close();await refresh();report(result.invited?"Invitation sent. Member must activate their account.":"Member access granted.")},s=>$("member-form").querySelector(".message").textContent=s);
function openReset(m){state.reset=m;$("reset-copy").textContent="Replace the password for "+m.name+" ("+m.department+")?";$("temp-password").value="";$("temp-credential").hidden=true;$("reset-confirm").hidden=false;$("reset-message").textContent="";$("reset-dialog").showModal()}
$("reset-confirm").onclick=async()=>{const b=$("reset-confirm");b.disabled=true;$("reset-message").textContent="Resetting credentials…";try{const result=await api("members/reset",{id:state.reset.id});if(!$("reset-dialog").open)return;$("temp-password").value=result.temporaryPassword;$("temp-credential").hidden=false;b.hidden=true;$("reset-message").textContent="Temporary password issued."}catch(e){$("reset-message").textContent=e.message}finally{b.disabled=false}};
$("copy-password").onclick=async()=>{try{await navigator.clipboard.writeText($("temp-password").value);$("reset-message").textContent="Copied. Deliver privately and clear your clipboard afterwards."}catch{$("temp-password").select();$("reset-message").textContent="Select and copy the password manually."}}
$("reset-dialog").addEventListener("close",()=>{$("temp-password").value="";$("temp-credential").hidden=true;state.reset=null;if(state.me&&state.view==="members")refresh()});
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
$("dataset").onchange=()=>{$("export-range").hidden=$("dataset").value==="tasks";for(const field of $("export-range").querySelectorAll("input"))field.required=!$("export-range").hidden};
bind($("export-form"),async b=>{if(b.table==="tasks"){delete b.from;delete b.to}const blob=await api("export",b,true);const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="iris-"+b.table+"."+b.format;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);report("Export downloaded.")});
