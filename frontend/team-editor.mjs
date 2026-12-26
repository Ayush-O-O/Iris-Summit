import {readFile,writeFile,rename,mkdir,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {z} from 'zod'

const digest=s=>createHash('sha256').update(s).digest('hex')
const roster=z.array(z.object({
 group:z.enum(['secretariat','advisory','usg','ca']),
 role:z.string().trim().min(1).max(180),
 name:z.string().max(180).optional(),
 image:z.string().max(4200000).optional(),
 bio:z.string().max(5000).optional(),
 trimBlack:z.boolean().optional(),
 socials:z.record(z.string(),z.string().max(1000)).optional()
}).passthrough()).min(1).max(500)

export function teamEditor(team){
 const file=join(team,'roster.js')
 let saving=false
 return {
  name:'iris-local-editor',apply:'serve',
  async transformIndexHtml(html,ctx){
   if(ctx.path!=='/editor.html')return html
   const version=digest(await readFile(file))
   return html.replace('<head>','<head><meta name="roster-version" content="'+version+'">')
  },
  configureServer(server){
   server.middlewares.use('/__iris_team',async(req,res)=>{
    function send(code,data){
     res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
     res.end(JSON.stringify(data))
    }
    const host='127.0.0.1:'+req.socket.localPort
    if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==host||
      req.headers.origin!=='http://'+host||req.method!=='POST'||req.headers['content-type']!=='application/json')
      return send(403,{error:'Open the editor at http://'+host+'/editor.html.'})
    if(saving)return send(409,{error:'A save is already in progress.'})
    saving=true
    const staged=[]
    try{
     let size=0
     const chunks=[]
     for await(const chunk of req){
      size+=chunk.length
      if(size>32000000)return send(413,{error:'Save fewer photos at once.'})
      chunks.push(chunk)
     }
     const input=JSON.parse(Buffer.concat(chunks).toString())
     const members=roster.parse(input.people)
     if(digest(await readFile(file))!==input.version)return send(409,{error:'The roster changed on disk. Reload before editing again.'})
     for(const member of members){
      if(!member.image?.startsWith('data:'))continue
      const prefix='data:image/webp;base64,'
      if(!member.image.startsWith(prefix))throw Error()
      const bytes=Buffer.from(member.image.slice(prefix.length),'base64')
      if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)!==bytes.length-8)throw Error()
      const name=randomUUID()+'.webp'
      await mkdir(join(team,'photos'),{recursive:true})
      const path=join(team,'photos',name)
      await writeFile(path,bytes,{flag:'wx'})
      staged.push(path)
      member.image='/team/photos/'+name
     }
     const output='window.IRIS_TEAM = '+JSON.stringify(members,null,2)+';\n'
     const tmp=join(team,'.roster-'+randomUUID()+'.tmp')
     staged.push(tmp)
     await writeFile(tmp,output,{flag:'wx'})
     await rename(tmp,file)
     staged.length=0
     send(200,{version:digest(output),people:members})
    }catch{
     await Promise.allSettled(staged.map(path=>rm(path,{force:true})))
     send(400,{error:'Could not save. Check member fields, photo size and project folder permissions.'})
    }finally{saving=false}
   })
  }
 }
}
