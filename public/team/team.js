(() => {
  "use strict";
  const groups = [
    {id:"secretariat", name:"Secretariat", description:"The summit’s executive leadership, responsible for its direction and standards."},
    {id:"advisory", name:"Advisory Board", description:"Experienced voices offering counsel and perspective throughout the summit."},
    {id:"usg", name:"Under-Secretaries-General", description:"Departmental leaders who bring the conference from plan to practice."}
  ];
  const roster = Array.isArray(window.IRIS_TEAM) ? window.IRIS_TEAM.filter(item => groups.some(g=>g.id===item.group) && typeof item.role==="string" && item.role.trim()) : [];
  const buttons = [...document.querySelectorAll("[data-filter]")];
  const search = document.getElementById("team-search");
  const host = document.getElementById("team-groups");
  const status = document.getElementById("team-status");
  const empty = document.getElementById("team-empty");
  let selected = "all";
  const node = (tag, className, value) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  };
  const $=id=>document.getElementById(id);
  const folio=$("folio");
  let visible=[],current=0;
  function portrait(member,full=false){
    const box=node("span","print");
    const letters=member.name?.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase()||"IR";
    const mark=node("span","monogram",letters);
    box.append(mark);
    if(member.image){
      try{
        const src=new URL(member.image,location.origin+"/");
        if(src.origin===location.origin && src.pathname.startsWith("/team/photos/")){
          const img=node("img","photo");
          img.alt=full?member.name||member.role:"";
          img.loading=full?"eager":"lazy";
          img.onload=()=>{mark.hidden=true;img.classList.add("ready")};
          img.onerror=()=>img.remove();
          if(typeof member.focus==="string")img.style.objectPosition=member.focus;
          img.src=src.href;box.append(img);
        }
      }catch{}
    }
    return box;
  }
  function openAt(i){
    current=(i+visible.length)%visible.length;
    const member=visible[current];
    $("full-photo").replaceChildren(portrait(member,true));
    $("person").textContent=member.name?.trim()||"To be announced";
    $("position").textContent=member.role;
    $("division").textContent=groups.find(g=>g.id===member.group).name;
    $("story").textContent=member.bio||"";
    $("index").textContent=(current+1)+" / "+visible.length;
    $("prev").disabled=$("next").disabled=visible.length<2;
    if(!folio.open)folio.showModal();
  }
  $("prev").onclick=()=>openAt(current-1);
  $("next").onclick=()=>openAt(current+1);
  $("dismiss").onclick=()=>folio.close();
  folio.onclick=e=>{if(e.target===folio)folio.close()};
  folio.onkeydown=e=>{
    if(e.key==="ArrowRight")openAt(current+1);
    if(e.key==="ArrowLeft")openAt(current-1);
  };
  $("layout").onclick=()=>{
    const list=host.classList.toggle("list");
    $("layout").setAttribute("aria-pressed",String(list));
    $("layout").title=list?"Portrait view":"List view";
  };
  function card(member){
    const index=visible.push(member)-1;
    const button=node("button","member-card");
    button.type="button";button.setAttribute("aria-haspopup","dialog");
    const mount=node("span","mount");
    const seal=node("img","seal");seal.alt="";seal.src="/assets/logo.webp";
    mount.append(portrait(member),seal);
    const caption=node("span","caption");
    caption.append(node("span","role",member.role),node("span","name",member.name?.trim()||"To be announced"),node("span","expand","↗"));
    button.append(mount,caption);
    button.onclick=()=>openAt(index);
    return button;
  }
  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    host.replaceChildren();visible=[];
    let count=0;
    for (const group of groups) {
      if (selected!=="all" && selected!==group.id) continue;
      const members=roster.filter(m=>m.group===group.id && (!query || (m.role+" "+(m.name||"")).toLocaleLowerCase().includes(query)));
      if(!members.length) continue;
      count+=members.length;
      const section=node("section","team-group "+group.id);
      section.id=group.id;
      const heading=node("div","group-heading");
      const title=node("h3","group-title",group.name);
      title.id=group.id+"-title";
      section.setAttribute("aria-labelledby",title.id);
      heading.append(title,node("small","group-count",String(members.length).padStart(2,"0")));
      const grid=node("div","member-grid");
      members.forEach(m=>grid.append(card(m)));
      section.append(heading,grid);
      host.append(section);
    }
    empty.hidden=count!==0;
    status.textContent = query ? count+" matching "+(count===1?"profile":"profiles") : "";
    buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.filter===selected)));
  }
  function choose(id){selected=id;render()}
  buttons.forEach(b=>b.addEventListener("click",()=>choose(b.dataset.filter)));
  search.addEventListener("input",render);
  document.getElementById("reset-filters").addEventListener("click",()=>{search.value="";choose("all");buttons[0].focus()});
  const menus=[...document.querySelectorAll("nav details")];
  document.addEventListener("click",e=>menus.forEach(m=>{if(!m.contains(e.target))m.open=false}));
  document.addEventListener("keydown",e=>{if(e.key==="Escape")menus.forEach(m=>m.open=false)});
  const infoDialog=document.getElementById("team-info");
  const info={
    fundraiser:["Fundraiser","Community contributions will open once payment details are confirmed."],
    about:["About IRIS MUN","IRIS brings students together to debate legislative proposals and practise international diplomacy through committee simulations."]
  };
  document.querySelectorAll("[data-team-info]").forEach(b=>b.addEventListener("click",()=>{
    const entry=info[b.dataset.teamInfo];if(!entry)return;
    menus.forEach(m=>m.open=false);
    document.getElementById("team-info-title").textContent=entry[0];
    document.getElementById("team-info-content").textContent=entry[1];
    infoDialog.showModal();
  }));
  document.getElementById("team-info-close").addEventListener("click",()=>infoDialog.close());
  // Curved linework inspired by the engraved borders on diplomatic documents.
  const canvas=$("engraving");
  function engrave(){
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio||1);
    canvas.width=w*d;canvas.height=h*d;
    const ctx=canvas.getContext("2d");ctx.scale(d,d);
    for(const mirror of [false,true]){
      ctx.save();ctx.translate(mirror?w:0,h*.5);ctx.scale(mirror?-1:1,1);
      const radius=Math.min(w*.21,360);
      for(let j=0;j<62;j++){
        ctx.beginPath();
        ctx.strokeStyle=j%6===0?"#85344688":"#a54e5a60";ctx.lineWidth=.65;
        for(let k=0;k<=480;k++){
          const a=Math.PI*(k/480-.5),phase=j/61;
          const r=radius*(.59+.29*phase+.105*Math.cos(7*a+phase*6.28));
          ctx.lineTo(r*Math.cos(a),r*Math.sin(a)*.78);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  new ResizeObserver(engrave).observe(canvas);
  render();
})();
