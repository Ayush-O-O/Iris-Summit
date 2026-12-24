const $=id=>document.getElementById(id);
const state={session:null,me:null,members:[],tasks:[],logs:[],attendance:[],view:"overview",generation:0,load:0,edit:null,reset:null,live:null,poll:null,debounce:null,fetching:null,queued:false,drafts:new Map()};
const labels={owner:"Secretariat administrator",head:"Department head",staff:"OC staff",open:"Open",working:"In progress",done:"Completed"};
const isHead=()=>state.me&&state.me.role!=="staff";
const isOwner=()=>state.me?.role==="owner";
const isCA=()=>state.me?.division==="ca";
const permittedMembers=()=>state.members.filter(m=>m.division!=="eb"&&m.enabled&&(isHead()||m.id===state.me?.id));
const el=(tag,text="",cls="")=>{const x=document.createElement(tag);x.textContent=String(text??"");if(cls)x.className=cls;return x};
const data=form=>Object.fromEntries(new FormData(form));
function dayAgo(n){const d=new Date(state.me.today+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10)}
function formatDate(d){return d?new Date(d+"T12:00:00Z").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}):"—"}
const report=(message="")=>{$("notice").textContent=message};
const authReport=(message="")=>{$("auth-message").textContent=message};
function stopLive(){state.live?.close();clearInterval(state.poll);clearTimeout(state.debounce);state.live=null;state.poll=null;state.debounce=null}
function showLogin(message=""){
 state.generation++;state.load++;stopLive();state.drafts.clear();
 Object.assign(state,{session:null,me:null,members:[],tasks:[],logs:[],attendance:[],view:"overview",edit:null,reset:null,fetching:null,queued:false});
 $("workspace").hidden=$("signout").hidden=true;$("login-view").hidden=false;
 $("login").hidden=false;$("auth-skeleton").hidden=$("password-change").hidden=true;
 for(const form of document.querySelectorAll("form"))form.reset();
 for(const id of ["member-rows","task-list","upcoming","activity","log-rows","attendance-rows","assignee-filter","task-assignee","attendance-member","departments"])$(id).replaceChildren();
 for(const id of ["member-name","member-role","avatar","scope","welcome","metric-open","metric-working","metric-done","metric-hours","logged-hours","referral-code"])$(id).textContent="";
 for(const d of document.querySelectorAll("dialog[open]"))d.close();
 $("temp-password").value="";$("temp-credential").hidden=true;$("reset-copy").textContent="";$("reset-message").textContent="";report("");authReport(message);
}
async function api(path,payload={},file=false){
 const generation=state.generation;
 const res=await fetch("/api/staff/"+path,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
 if(generation!==state.generation)throw new Error("Session ended.");
 if(!res.ok){const err=await res.json().catch(()=>({}));const e=new Error(err.error||"Request failed. Try again.");e.status=res.status;throw e}
 const output=file?await res.blob():await res.json();
 if(generation!==state.generation)throw new Error("Session ended.");
 return output;
}
function bind(form,handler,feedback=report){
 form.addEventListener("submit",async e=>{e.preventDefault();if(form.dataset.busy)return;const gen=state.generation;const buttons=[...form.querySelectorAll("button[type=submit],button:not([type])")];
 form.dataset.busy="1";buttons.forEach(b=>b.disabled=true);feedback("");
 try{await handler(data(form))}catch(e){if(gen===state.generation)feedback(e.message||"Please retry.")}finally{delete form.dataset.busy;buttons.forEach(b=>b.disabled=false)}
 });
}
function applySnapshot(snapshot,initial=false){
 if(!snapshot?.me)throw Error("Workspace unavailable.");
 if(snapshot.me.resetRequired){stopLive();$("auth-skeleton").hidden=$("login").hidden=$("workspace").hidden=true;$("login-view").hidden=false;$("password-change").hidden=false;$("signout").hidden=false;return}
 const me=state.me=snapshot.me;for(const k of ["members","tasks","logs","attendance"])state[k]=snapshot[k]||[];
 state.session=true;
 $("member-name").textContent=me.name;$("member-role").textContent=(me.designation||labels[me.role])+" · "+me.department;
 $("avatar").textContent=me.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("");
 $("scope").textContent=isOwner()?"All departments":isHead()?me.department+" department":"My assignments";
 $("work-date").textContent=formatDate(me.today)+" · IST";
 $("welcome").textContent="Welcome, "+me.name.split(" ")[0]+".";
 $("welcome-description").textContent=isCA()?"Manage your outreach assignments and referral identity.":"Keep your assignments and work records current as the inaugural summit takes shape.";
 $("ca-referral").hidden=!isCA();$("referral-code").textContent=me.referralCode||"";
 document.querySelectorAll("[data-oc-only]").forEach(e=>e.hidden=isCA());
 $("secretariat-link").hidden=!isOwner();$("new-task").hidden=!isHead();$("add-member").hidden=!isOwner();$("attendance-form").hidden=!isHead();
 if(initial){
  for(const id of ["log-form","attendance-form"]){const date=$(id).elements.workDate;date.min=dayAgo(6);date.max=me.today;date.value=me.today}
  $("export-form").elements.from.value=dayAgo(6);$("export-form").elements.to.value=me.today;$("export-form").elements.to.max=me.today;
 }
 $("login-view").hidden=true;$("workspace").hidden=$("signout").hidden=false;$("auth-skeleton").hidden=true;
 if(initial){openView("overview");startLive()}else paintCurrent();
}
async function restore(){
 const g=state.generation;
 try{const snapshot=await api("snapshot");if(g===state.generation)applySnapshot(snapshot,true)}catch(e){if(g===state.generation)showLogin(e.status===401||e.status===403?"":e.message)}
}
bind($("login"),async b=>{
 $("login").hidden=true;$("auth-skeleton").hidden=false;
 try{const result=await api("login",{email:b.email.trim(),password:b.password});$("login").reset();applySnapshot(result.snapshot||await api("snapshot"),true)}
 catch(e){$("auth-skeleton").hidden=true;$("login").hidden=false;throw e}
},authReport);
async function signOut(message="Signed out on this device."){try{await api("logout");showLogin(message)}catch(e){state.me?report(e.message):authReport(e.message)}}
bind($("password-change"),async b=>{if(b.password!==b.confirm)throw Error("Passwords do not match.");await api("password/change",{password:b.password});await signOut("Password changed. Sign in with your new password.")},authReport);
$("signout").onclick=()=>signOut();
$("copy-referral").onclick=async()=>{try{await navigator.clipboard.writeText($("referral-code").textContent)}catch{report("Select and copy your referral code.")}};
const pageTitles={overview:"Staff overview",tasks:"Task board",logs:"Work logs",attendance:"Attendance",members:"Team directory",export:"Data export"};
function paintCurrent(){
 paintOptions();
 if(state.view==="overview")paintOverview();
 if(state.view==="tasks")paintTasks();
 if(state.view==="logs")paintLogs();
 if(state.view==="attendance")paintAttendance();
 if(state.view==="members")paintMembers();
}
function openView(view){
 if(!state.me||isCA()&&!["overview","tasks"].includes(view))return;
 state.view=view;
 for(const v of Object.keys(pageTitles))$(v).hidden=v!==view;
 document.querySelectorAll("[data-view]").forEach(b=>{if(b.dataset.view===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")});
 $("page-title").textContent=isCA()&&view==="overview"?"Ambassador overview":pageTitles[view];
 $("page-kicker").textContent=view==="overview"?"Operations dashboard":state.me.department+" / Operations";
 report();paintCurrent();
}
document.querySelectorAll("[data-view],[data-jump]").forEach(b=>b.onclick=()=>openView(b.dataset.view||b.dataset.jump));
$("refresh").onclick=()=>refresh(true);
function filters(){return Object.fromEntries(Object.entries(data($("task-filters"))).filter(([,v])=>v))}
async function refresh(manual=false){
 if(!state.me)return;
 if(state.fetching){state.queued=true;return state.fetching}
 const gen=state.generation,seq=++state.load;
 const job=(async()=>{
  try{
   const snapshot=await api("snapshot");
   if(gen!==state.generation||seq!==state.load)return;
   applySnapshot(snapshot,false);
  }catch(e){
   if(gen!==state.generation)return;
   if(e.status===401||e.status===403){showLogin("Session revoked or expired. Sign in again.");return}
   if(manual)report(e.message);
  }
 })();
 state.fetching=job;
 try{await job}finally{if(gen===state.generation){state.fetching=null;if(state.queued){state.queued=false;scheduleRefresh()}}}
}
function scheduleRefresh(){if(!state.me||state.debounce)return;state.debounce=setTimeout(()=>{state.debounce=null;void refresh()},300)}
function startLive(){
 stopLive();
 if(typeof EventSource==="function"){
  const stream=new EventSource("/api/staff/live");state.live=stream;
  stream.addEventListener("ready",scheduleRefresh);stream.addEventListener("changed",scheduleRefresh);
 }
 // Reconcile missed events after connection interruptions without blocking navigation.
 state.poll=setInterval(()=>{if(document.visibilityState==="visible")scheduleRefresh()},30000);
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&state.me)scheduleRefresh()});
window.addEventListener("pagehide",stopLive);
window.addEventListener("pageshow",e=>{if(e.persisted&&state.me){startLive();scheduleRefresh()}});
function options(select,items,all=false){const prev=select.value;select.replaceChildren();if(all)select.append(new Option("All permitted",""));for(const m of items)select.append(new Option(m.name+" · "+m.department,m.id));if([...select.options].some(o=>o.value===prev))select.value=prev}
function paintOptions(){const list=permittedMembers();options($("task-assignee"),list);options($("attendance-member"),list.filter(m=>m.division!=="ca"));options($("assignee-filter"),list,true);$("departments").replaceChildren(...[...new Set(state.members.map(m=>m.department))].map(d=>new Option(d,d)))}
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
bind($("task-filters"),()=>paintTasks());
function paintTasks(){
 const board=$("task-list"),focused=document.activeElement,focusId=focused?.closest?.("[data-task-id]")?.dataset.taskId,focusName=focused?.name,selection=focused?.tagName==="TEXTAREA"?[focused.selectionStart,focused.selectionEnd]:null;board.replaceChildren();
 for(const key of ["open","working","done"]){
  const activeFilters=filters();const tasks=state.tasks.filter(t=>t.status===key&&Object.entries(activeFilters).every(([k,v])=>t[k]===v)),lane=el("section","","lane"),head=el("h3",labels[key]);head.append(el("span",tasks.length));lane.append(head);
  if(!tasks.length)empty(lane,"No tasks.");
  for(const task of tasks){
   const card=el("article","","task");card.append(badge(task.priority),el("h3",task.title),el("small",task.assignee_name),el("small","Due "+formatDate(task.due_date)));
   if(isHead()){const edit=el("button","Edit assignment ↗","text-button");edit.type="button";edit.onclick=()=>openTask(task);card.append(edit)}
   const form=document.createElement("form");form.dataset.taskId=task.id;const draft=state.drafts.get(task.id);const label=el("label","Status"),sel=document.createElement("select");sel.name="status";for(const v of ["open","working","done"])sel.append(new Option(labels[v],v));sel.value=draft?.status||task.status;label.append(sel);
   const ln=el("label","Progress notes"),notes=document.createElement("textarea");notes.name="notes";notes.rows=3;notes.maxLength=2000;notes.value=draft?.notes??task.notes;ln.append(notes);
   const btn=el("button","Save progress","button outline");btn.type="submit";const msg=el("small");msg.setAttribute("role","status");form.append(label,ln,btn,msg);
   form.addEventListener("input",()=>state.drafts.set(task.id,{status:sel.value,notes:notes.value,version:draft?.version??task.version}));
   if(draft&&draft.version!==task.version){msg.textContent="This task changed. Review the latest record before saving.";const discard=el("button","Discard draft","text-button");discard.type="button";discard.onclick=()=>{state.drafts.delete(task.id);paintTasks()};form.append(discard)}
   bind(form,async b=>{const updated=await api("tasks/update",{...b,id:task.id,version:state.drafts.get(task.id)?.version??task.version});state.drafts.delete(task.id);mergeTask(updated);paintCurrent();scheduleRefresh()},s=>msg.textContent=s);
   card.append(form);lane.append(card);
  }
  board.append(lane);
 }
 if(focusId&&focusName){const f=[...board.querySelectorAll("form")].find(x=>x.dataset.taskId===focusId)?.elements[focusName];if(f){f.focus({preventScroll:true});if(selection&&f.tagName==="TEXTAREA")f.setSelectionRange(...selection)}}
}
function mergeTask(t){if(!t?.id)return;state.load++;const old=state.tasks.find(x=>x.id===t.id);const item={...old,...t,assignee_name:state.members.find(m=>m.id===t.assignee)?.name||old?.assignee_name||state.me.name};state.tasks=[item,...state.tasks.filter(x=>x.id!==t.id)]}

function openTask(task=null){state.edit=task;const form=$("task-form");form.reset();$("task-dialog-title").textContent=task?"Edit assignment":"Assign task";form.querySelector(".message").textContent="";paintOptions();if(task)for(const k of ["title","assignee","priority","notes","dueDate"])form.elements[k].value=k==="dueDate"?task.due_date||"":task[k];$("task-dialog").showModal()}
$("new-task").onclick=()=>openTask();
bind($("task-form"),async b=>{b.dueDate=b.dueDate||null;const task=await api(state.edit?"tasks/update":"tasks/create",state.edit?{...b,id:state.edit.id,version:state.edit.version}:b);mergeTask(task);$("task-dialog").close();state.edit=null;paintCurrent();scheduleRefresh()},s=>$("task-form").querySelector(".message").textContent=s);
function rows(id,items,paint,columns){const tbody=$(id);tbody.replaceChildren();if(!items.length){const tr=tbody.insertRow(),td=tr.insertCell();td.colSpan=columns;td.textContent="No records yet.";td.className="empty"}else for(const item of items){const tr=tbody.insertRow();for(const value of paint(item)){const cell=tr.insertCell();if(value instanceof Node)cell.append(value);else cell.textContent=value??"—"}}}
function paintLogs(){rows("log-rows",state.logs,l=>[l.name,formatDate(l.work_date),l.hours,l.note||"—"],4);$("logged-hours").textContent=state.logs.reduce((s,l)=>s+Number(l.hours),0)+" hours total"}
bind($("log-form"),async b=>{await api("logs/save",{...b,hours:Number(b.hours)});scheduleRefresh()});
function paintAttendance(){rows("attendance-rows",state.attendance,a=>[a.name,a.department,formatDate(a.work_date),badge(a.state)],4)}
bind($("attendance-form"),async b=>{await api("attendance/save",b);scheduleRefresh()});
function paintMembers(){rows("member-rows",state.members,m=>{
 const controls=el("div","","inline-controls");
 if(m.id!==state.me.id&&m.role!=="owner"&&(isOwner()||(isHead()&&m.role==="staff"&&m.department===state.me.department))&&m.enabled){const b=el("button","Reset password","text-button");b.onclick=()=>openReset(m);controls.append(b)}
 if(isOwner()&&m.role!=="owner"){const b=el("button",m.enabled?"Disable":"Enable","text-button");b.onclick=async()=>{if(!confirm((m.enabled?"Disable ":"Enable ")+m.name+"'s staff access?"))return;b.disabled=true;try{await api("members/toggle",{id:m.id,enabled:!m.enabled});scheduleRefresh()}catch(e){report(e.message);b.disabled=false}};controls.append(b)}
 if(!controls.children.length)controls.textContent="—";
 const access=!m.enabled?"Disabled":m.credentialStatus==="resetting"?"Reset in progress":m.credentialStatus==="change_required"?"Password change required":"Active";
 return [m.name,m.department,m.designation||labels[m.role],access,controls]
},5)}
const designations={secretariat:[],advisory:[],usg:["USG"],eb:["Chair","Co-Chair"],ca:["Campus Ambassador"]};
const fixedDepartment={secretariat:"Secretariat",advisory:"Advisory Board",ca:"Campus Ambassadors"};
const accessCopy={secretariat:"OC workspace only. Admin access requires a separate privileged grant.",advisory:"OC workspace: own tasks and work records.",usg:"OC workspace: assigned department only.",eb:"Executive Board portal: assigned committee only.",ca:"Shared workspace: own assignments and referral code."};
function memberDivision(){
 const f=$("member-form"),d=f.elements.division.value;
 const designation=$("member-designation");designation.value=designations[d][0]||"";designation.readOnly=!["secretariat","advisory","eb"].includes(d);$("designation-options").replaceChildren(...designations[d].map(v=>new Option(v,v)));
 f.elements.department.value=fixedDepartment[d]||"";f.elements.department.readOnly=!!fixedDepartment[d];
 $("member-access").textContent=accessCopy[d];
}
$("member-division").onchange=memberDivision;
$("add-member").onclick=()=>{$("member-form").reset();memberDivision();$("member-form").querySelector(".message").textContent="";$("member-dialog").showModal()};
bind($("member-form"),async b=>{const result=await api("members/add",{...b,invite:b.invite==="true"});$("member-dialog").close();scheduleRefresh();report(result.invited?"Invitation sent. Member must activate their account.":"Member access granted.")},s=>$("member-form").querySelector(".message").textContent=s);
function openReset(m){state.reset=m;$("reset-copy").textContent="Replace the password for "+m.name+" ("+m.department+")?";$("temp-password").value="";$("temp-credential").hidden=true;$("reset-confirm").hidden=false;$("reset-message").textContent="";$("reset-dialog").showModal()}
$("reset-confirm").onclick=async()=>{const b=$("reset-confirm");b.disabled=true;$("reset-message").textContent="Resetting credentials…";try{const result=await api("members/reset",{id:state.reset.id});if(!$("reset-dialog").open)return;$("temp-password").value=result.temporaryPassword;$("temp-credential").hidden=false;b.hidden=true;$("reset-message").textContent="Temporary password issued."}catch(e){$("reset-message").textContent=e.message}finally{b.disabled=false}};
$("copy-password").onclick=async()=>{try{await navigator.clipboard.writeText($("temp-password").value);$("reset-message").textContent="Copied. Deliver privately and clear your clipboard afterwards."}catch{$("temp-password").select();$("reset-message").textContent="Select and copy the password manually."}}
$("reset-dialog").addEventListener("close",()=>{$("temp-password").value="";$("temp-credential").hidden=true;state.reset=null;if(state.me&&state.view==="members")refresh()});
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
$("dataset").onchange=()=>{$("export-range").hidden=$("dataset").value==="tasks";for(const field of $("export-range").querySelectorAll("input"))field.required=!$("export-range").hidden};
bind($("export-form"),async b=>{if(b.table==="tasks"){delete b.from;delete b.to}const blob=await api("export",b,true);const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="iris-"+b.table+"."+b.format;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);report("Export downloaded.")});

void restore();
