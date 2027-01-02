import {verificationQR} from "./verificationQR"
import { founderPaths } from '../src/founder'
import { layoutFor, titles } from '../../portal/api/designs.mjs'

// Original calligraphic lettering of Vaibhavi Singh for the IRIS stationery.
const presidentPaths = [
  'M5 36C8 17 28 5 26 22L22 66Q46 23 62 9C73 1 62 21 44 32 M42 49C37 40 24 65 34 60L45 45Q36 68 52 50L56 43Q45 69 63 48L80 12C89 4 82 29 62 46L56 61C82 33 61 71 78 54L99 13C110 0 97 34 76 52C69 77 101 37 82 46Q83 59 96 50C101 40 108 40 104 47C89 69 91 48 104 44Q97 71 116 43Q110 81 132 42Q120 70 142 47 M59 35l1 -2M135 34l1 -2',
  'M202 27C220 -6 155 10 172 34C181 45 207 49 191 62C172 77 141 64 161 51Q175 43 182 54 M195 60Q204 54 210 42Q196 71 218 45L211 60C238 27 212 70 234 51C250 32 240 50 233 58Q224 61 230 50L244 44Q232 87 211 85C194 78 249 59 258 42C285 -4 278 6 265 35L249 61Q275 34 266 55C262 65 276 60 306 40 M213 34l1 -2',
  'M19 76Q77 64 144 73M249 74Q279 71 314 58',
]
function lines(ctx, text, width) {
  return text.split('\n').flatMap(p => {
    const out = ['']
    for (const word of p.split(/\s+/)) {
      const line = (out.at(-1)+' '+word).trim()
      if (out.at(-1) && ctx.measureText(line).width > width) out.push(word)
      else out[out.length-1] = line
    }
    return out
  })
}
export function draw(canvas, data, art, logo) {
  const {type, name, body, edition, date, reference, layout = layoutFor(type)} = data
  const certificate = titles[type].startsWith('Certificate')
  const width=1000, height=art ? Math.round(width*art.naturalHeight/art.naturalWidth) : certificate ? 707 : 1414
  if(height<400 || height>2500) throw Error('Choose a less extreme aspect ratio for the artwork.')
  canvas.width=2000
  canvas.height=height*2
  const c=canvas.getContext('2d')
  c.scale(2,2)
  c.fillStyle='#fffdf8'
  c.fillRect(0,0,width,height)
  const wine='#713844', ink='#31262b', gold='#9b7642'
  c.textAlign='center'
  c.textBaseline='middle'
  function text(value,x,y,px,max,color=ink,font='Georgia,serif'){
    c.font=px+'px '+font
    c.fillStyle=color
    c.fillText(value,x,y,max)
  }
  if(art) c.drawImage(art,0,0,width,height)
  else {
    c.strokeStyle=gold
    for(const [margin,weight] of [[23,2],[30,0.7]]){
      c.lineWidth=weight
      c.strokeRect(margin,margin,width-2*margin,height-2*margin)
    }
    const r=certificate?34:55, cy=certificate?84:132
    c.save()
    c.beginPath();c.arc(500,cy,r,0,Math.PI*2);c.clip()
    c.drawImage(logo,0,(logo.naturalHeight-logo.naturalWidth)*.4,logo.naturalWidth,logo.naturalWidth,500-r,cy-r,2*r,2*r)
    c.restore()
    text('I R I S   S U M M I T',500,certificate?140:225,certificate?16:22,700,gold,'Arial')
    text(titles[type],500,certificate?187:302,certificate?47:62,850,wine)
    text(edition,500,certificate?227:361,certificate?19:25,790)
  }
  for(const [k,[x,y,s]] of Object.entries(layout)){
    if(!s)continue
    const X=x*10,Y=height*y/100,S=s*10
    c.save()
    c.translate(X,Y)
    if(k==='founder'||k==='president'){
      const founder=k==='founder'
      c.scale(S/250,S/250)
      c.save();c.translate(-115,-75);c.scale(230/318,230/318)
      c.strokeStyle=wine;c.lineWidth=3;c.lineCap='round';c.lineJoin='round'
      for(const path of founder?founderPaths:presidentPaths)c.stroke(new Path2D(path))
      c.restore()
      c.fillStyle=gold;c.fillRect(-117,3,234,1)
      text(founder?'Harsh Aditya':'Vaibhavi Singh',0,26,23,240)
      text(founder?'Founder':'President & CA Head',0,53,17,248,wine,'Arial')
    }else if(k==='name')text(name,0,0,S,830,wine)
    else if(k==='body'){
      let size=S, parts
      const maxWidth=certificate?742:756
      do{
        c.font=size+'px Georgia,serif'
        parts=lines(c,body,maxWidth)
        if(parts.length*size*1.46 < height*(certificate?.22:.30) || size<=10)break
        size--
      }while(size>0)
      if(!certificate)c.textAlign='left'
      parts.forEach((line,n)=>text(line,certificate?0:-maxWidth/2,(n-(parts.length-1)/2)*size*1.46,size,maxWidth))
    }else text(k==='date'?date:reference,0,0,S,390,ink,'Arial')
    c.restore()
  }
  if(reference?.startsWith("IRIS-CERT-"))c.drawImage(verificationQR(reference),459,height-90,82,82)
}
