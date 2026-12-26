export function mountEngraving(canvas: HTMLCanvasElement){
  function engrave(){
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio||1);
    canvas.width=w*d;canvas.height=h*d;
    const ctx=canvas.getContext("2d");if(!ctx)return;ctx.scale(d,d);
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
  const observer=new ResizeObserver(engrave)
  observer.observe(canvas)
  return ()=>observer.disconnect()
}
