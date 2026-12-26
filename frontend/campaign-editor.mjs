import {readFile,writeFile,rename,mkdir,rm} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import sharp from 'sharp'
import jsQR from 'jsqr'
import {z} from 'zod'

const file=z.string().max(14000000).nullable()
const request=z.strictObject({brochure:file,poster:file,qr:file,upi:z.union([z.literal(''),z.string().regex(/^[\w.-]{2,150}@[a-z0-9.-]{2,64}$/i)])})
export function campaignEditor(root){
 const config=join(root,'frontend/campaign.json'),dir=join(root,'public/campaign')
 let busy=false
 return {name:'iris-campaign',apply:'serve',configureServer(server){
  server.middlewares.use('/__iris_campaign',async(req,res)=>{
   function reply(status,message){res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify({message}))}
   const host='127.0.0.1:'+req.socket.localPort
   if(req.method!=='POST'||req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reply(403,'Use the local editor.')
   if(busy)return reply(409,'Save already in progress.')
   busy=true
   const staged=[]
   let issue='Check the UPI ID and file formats.'
   try{
    const parts=[]
    let length=0
    for await(const p of req){length+=p.length;if(length>30000000)return reply(413,'Files are too large.');parts.push(p)}
    const input=request.parse(JSON.parse(Buffer.concat(parts).toString()))
    const old=JSON.parse(await readFile(config,'utf8')),current={...old,upi:input.upi}
    await mkdir(dir,{recursive:true})
    for(const key of ['brochure','poster','qr']){
     if(input[key]===null)continue
     if(!input[key]){current[key]='';continue}
     issue='Invalid '+key+'. Use a PDF up to 10 MB or a PNG, JPEG or WebP up to 5 MB.'
     const raw=Buffer.from(input[key],'base64')
     let bytes=raw,ext='pdf'
     if(key==='brochure'){
      if(raw.length>10000000||raw.toString('ascii',0,5)!=='%PDF-'||!raw.subarray(-1024).includes('%%EOF'))throw Error()
     }else{
      if(raw.length>5000000)throw Error()
      const image=sharp(raw,{limitInputPixels:24000000})
      if(!['jpeg','png','webp'].includes((await image.metadata()).format))throw Error()
      ext=key==='qr'?'png':'webp'
      bytes=key==='qr'?await image.rotate().resize({width:1200,withoutEnlargement:true}).png().toBuffer():await image.rotate().webp({quality:92}).toBuffer()
     }
     const name=key+'-'+randomUUID()+'.'+ext,path=join(dir,name)
     await writeFile(path,bytes,{flag:'wx'});staged.push(path);current[key]='/campaign/'+name
    }
    if(current.qr){
     issue='Use a clear UPI QR with no fixed amount and enter its matching UPI ID.'
     const {data,info}=await sharp(join(root,'public',current.qr)).flatten({background:'white'}).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
     const code=jsQR(new Uint8ClampedArray(data),info.width,info.height)
     const uri=new URL(code.data)
     if(uri.protocol!=='upi:'||uri.hostname!=='pay'||uri.searchParams.getAll('pa').length!==1||uri.searchParams.get('pa').toLowerCase()!==current.upi.toLowerCase()||Number(uri.searchParams.get('am'))!==0)throw Error()
    }
    issue='Could not save the campaign files.'
    const tmp=config+'.tmp'
    await writeFile(tmp,JSON.stringify(current,null,2)+'\n');await rename(tmp,config)
    for(const key of ['qr','poster','brochure'])if(old[key]!==current[key]&&/^\/campaign\/[a-z]+-[a-f0-9-]+\.(webp|pdf|png)$/.test(old[key]))await rm(join(root,'public',old[key]),{force:true}).catch(()=>{})
    reply(200,'Saved. Refresh the public pages to preview.')
   }catch{await Promise.allSettled(staged.map(p=>rm(p,{force:true})));reply(400,issue)}
   finally{busy=false}
  })
 }}
}
