// Measure uniform black edge strips on a small local sample. Never modify the file.
const cache=new Map<string,number[]>()
export function edges(img:HTMLImageElement,trim=false){
 const none=[0,0,0,0]
 if(!trim)return none
 const known=cache.get(img.src)
 if(known)return known
 const canvas=document.createElement('canvas')
 const w=canvas.width=Math.min(img.naturalWidth,480)
 const h=canvas.height=Math.min(img.naturalHeight,480)
 const ctx=canvas.getContext('2d')
 if(!ctx)return none
 ctx.drawImage(img,0,0,w,h)
 const pixels=ctx.getImageData(0,0,w,h).data
 function margin(horizontal:boolean,end:boolean){
  const n=horizontal?h:w,m=horizontal?w:h
  for(let i=0;i<n*.38;i++){
   const pos=end?n-1-i:i
   let light=0
   for(let j=0;j<m;j++){
    const k=(horizontal?pos*w+j:j*w+pos)*4
    if(Math.max(pixels[k],pixels[k+1],pixels[k+2])>18)light++
   }
   if(light>m*.012)return i>=Math.max(2,n*.01)?i/n:0
  }
  return 0
 }
 const result=[margin(true,false),margin(false,true),margin(true,true),margin(false,false)]
 if(!img.src.startsWith("data:"))cache.set(img.src,result)
 return result
}
