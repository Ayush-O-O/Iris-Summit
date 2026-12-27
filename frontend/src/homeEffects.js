export function startHome(){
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
    const draft = `Subject: IRIS Summit | ${button.dataset.event} | ${name} enquiry

Dear IRIS Secretariat,

We would like to discuss the ${name} package (${price}) for ${button.dataset.event}.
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

return ()=>cancelAnimationFrame(frame)
}