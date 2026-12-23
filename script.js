// Waitlist registration only.
const WAITLIST_URL = IRIS_READY ? IRIS_API + "/rpc/iris_join_waitlist" : "";
const dialog = document.querySelector("dialog");
const form = document.querySelector("form");
const result = form.querySelector('[role="status"]');
const menus = document.querySelectorAll("nav details");
const descriptions = {
  "Before the summit": "Read your mandate. Find two reliable sources for your assigned position, write a one-minute opening statement and identify one compromise you could accept.",
  "On the floor": "Raise your placard to request the floor. Once recognised, address the chair, state your position and propose a specific change. Follow the chair’s instructions for motions and voting.",
  "School delegations": "Choose a faculty adviser, collect expressions of interest and note each student’s preferred role. Wait for eligibility and group registration details before making travel arrangements.",
  "Committees & Councils": "Joint Parliamentary Committee (JPC) · Agenda TBD. Additional councils will be announced soon.",
  "Delegate Allocations": "Portfolio assignments and the itinerary will be available after registration opens.",
  "Campus Ambassadors": "Represent IRIS at your school or college and help coordinate a delegation. Applications opening soon.",
  "Fundraiser": "Community contributions will open once payment details are confirmed.",
  "About IRIS MUN": "IRIS brings students together to debate legislative proposals and practise international diplomacy through committee simulations.",
  "Secretariat & Teams": "The Organizing Committee, Delegate Affairs and Finance team directory is coming soon.",
  "Contact Us": "Official contact channels will be announced soon."
};

function closeMenus(except) {
  menus.forEach(menu => { if (menu !== except) menu.open = false; });
}
document.addEventListener("click", event => closeMenus(event.target.closest("details")));
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeMenus();
});
document.querySelectorAll("[data-info], .notify").forEach(button => {
  button.onclick = () => {
    closeMenus();
    const key = button.dataset.info;
    document.querySelector("#title").textContent = key || "Notify Me";
    document.querySelector("#description").textContent = key ? descriptions[key]
      : WAITLIST_URL ? "Leave your details for application alerts."
      : "Preview only. No details are sent or saved.";
    form.hidden = Boolean(key);
    result.textContent = "";
    dialog.showModal();
  };
});
document.querySelector("#close").onclick = () => dialog.close();
dialog.onclose = () => form.reset();
const submit = document.querySelector("#submit");
if (!WAITLIST_URL) submit.textContent = "Test form →";
form.onsubmit = async event => {
  event.preventDefault();
  if (!WAITLIST_URL) {
    result.textContent = "Fields validated. No registration was created.";
    return;
  }
  submit.disabled = true;
  result.textContent = "Submitting…";
  try {
    const response = await fetch(WAITLIST_URL, {
      method:"POST", headers:{"Content-Type":"application/json",apikey:IRIS_KEY},
      body:JSON.stringify(Object.fromEntries(new FormData(form)))
    });
    if (!response.ok) throw Error();
    result.textContent = "You’re on the waitlist.";
    form.reset();
  } catch {
    result.textContent = "Could not confirm your signup. Please try again.";
  } finally {
    submit.disabled = false;
  }
};
// Draw each row as a segmented arc in an oblique projection.
const svg = document.querySelector("figure svg");
const seating = document.querySelector("#seating");
const point = (angle,r) => [r*Math.cos(angle), r*.62*Math.sin(angle)];
function arc(a,b,r){
  return 'M'+point(a,r)+' A'+r+' '+r*.62+' 0 0 1 '+point(b,r);
}
let benches = "";
for(let block=0; block<8; block++){
  const a = block*Math.PI/4+.058;
  const b = (block+1)*Math.PI/4-.058;
  for(const r of [80,103,126]){
    let d = arc(a,b,r)+arc(a,b,r+11);
    const count = Math.round(r/13);
    for(let i=0; i<=count; i++){
      const t=a+(b-a)*i/count;
      d+=" M"+point(t,r)+" L"+point(t,r+11);
      if(i<count){
        const mid=t+(b-a)/count/2;
        d+=arc(mid-.026,mid+.026,r+15);
      }
    }
    benches+='<path d="'+d+'" stroke="'+(block<4?'#362a22':'#b67975')+'"/>';
  }
}
seating.innerHTML=benches;
const motion = document.querySelector("#motion");
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let phase=2.45, previous=0;
function animate(time){
  if(previous) phase+=Math.min(50,time-previous)*.00032;
  previous=time;
  document.querySelector("#marker").setAttribute("transform",
    "translate("+242*Math.cos(phase)+" "+103*Math.sin(phase)+")");
  if(!paused) frame=requestAnimationFrame(animate);
}
let frame;
function setMotion(){
  cancelAnimationFrame(frame);
  previous=0;
  motion.textContent=paused?"▷":"Ⅱ";
  motion.setAttribute("aria-label",(paused?"Play":"Pause")+" diagram animation");
  animate(0);
}
motion.onclick=()=>{paused=!paused;setMotion()};
setMotion();
svg.onpointermove=e=>{
  if(paused) return;
  const box=svg.getBoundingClientRect();
  seating.style.transform="rotate("+((e.clientX-box.left)/box.width-.5)*10+"deg)";
};
svg.onpointerleave=()=>seating.style.transform="";


// Each tier stays open independently so visitors can compare packages.
const tiers = [...document.querySelectorAll(".tier")];
const compare = document.querySelector("#compare");
function updateCompare(){
  compare.textContent = tiers.every(t => t.open) ? "Collapse all −" : "Expand all +";
}
tiers.forEach(t => t.addEventListener("toggle",updateCompare));
compare.onclick = () => {
  const open = !tiers.every(t => t.open);
  tiers.forEach(t => t.open = open);
  updateCompare();
};
document.querySelectorAll(".draft").forEach(button => {
  button.onclick = () => {
    const {name,price} = button.dataset;
    const draft = `Subject: IRIS MUN | ${name} enquiry

Dear IRIS Secretariat,

We would like to discuss the ${name} package (${price}) for the inaugural summit.
Our organisation: [name]
Our priorities: [goals and preferred benefits]

Could we arrange a short call or meeting to discuss the details?
Suggested times: [availability]

Regards,
[Name and contact details]`;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([draft],{type:"text/plain;charset=utf-8"}));
    link.download = "IRIS-"+name.split(" ")[0]+"-enquiry.txt";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  };
});
