export function startTimer(){
const wave = document.querySelector('#wave');
for(let i=0;i<220;i++){
  const a=i*Math.PI/110;
  const r=174+17*Math.sin(5*a)+12*Math.cos(3*a);
  const spread=6+29*Math.pow(Math.cos(4*a+.3),2);
  const bar=document.createElementNS('http://www.w3.org/2000/svg','path');
  bar.setAttribute('d','M250 '+(250-r-spread)+'v'+(spread*2));
  bar.setAttribute('transform','rotate('+(i*360/220)+' 250 250)');
  bar.setAttribute('stroke-width','1.7');
  bar.setAttribute('opacity',.68+.28*Math.sin(3*a));
  wave.append(bar);
}
const start=document.querySelector('#start'), state=document.querySelector('#state');
let remaining=60000, end=0, interval=null;
function paint(){
  const s=Math.ceil(remaining/1000);
  document.querySelector('output').textContent=s===60?'01:00':'00:'+String(s).padStart(2,'0');
  document.querySelector('#progress').style.strokeDashoffset=60-remaining/1000;
}
function stop(label){
  clearInterval(interval);
  interval=null;
  state.textContent=label;
  start.textContent=remaining===0?'Try again':remaining===60000?'Start practice':'Resume';
  wave.closest('.studio').classList.remove('running');
  paint();
}
function tick(){
  remaining=Math.max(0,end-Date.now());
  if(!remaining) stop('Time’s up');
  else paint();
}
start.onclick=()=>{
  if(interval!==null){
    tick();
    if(remaining) stop('Paused');
    return;
  }
  if(!remaining) remaining=60000;
  end=Date.now()+remaining;
  state.textContent='Your turn';
  start.textContent='Pause';
  wave.closest('.studio').classList.add('running');
  paint();
  interval=setInterval(tick,100);
};
document.querySelector('#reset').onclick=()=>{remaining=60000;stop('Ready')};
return ()=>clearInterval(interval)
}