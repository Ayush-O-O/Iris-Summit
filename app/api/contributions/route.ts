import {NextRequest} from "next/server"
import {createHash,randomUUID} from "node:crypto"
import {AwsClient} from "aws4fetch"
import sharp from "sharp"
import {z} from "zod"
import {validOrigin,limit,trustedIp,json,Failure} from "@/lib/security"
import campaign from "@/frontend/campaign.json"

export const runtime="nodejs"
function destination(){
 const {IRIS_RECEIPT_BUCKET:bucket,IRIS_RECEIPT_REGION:region,IRIS_RECEIPT_KEY:accessKeyId,IRIS_RECEIPT_SECRET:secretAccessKey}=process.env
 if(process.env.IRIS_DONATIONS_OPEN!=="true"||!campaign.upi||!campaign.qr||!bucket||!region||!accessKeyId||!secretAccessKey||
 !/^[a-z0-9-]{3,63}$/.test(bucket)||!/^[-a-z0-9]+$/.test(region))return null
 return {url:'https://'+bucket+'.s3.'+region+'.amazonaws.com/iris-receipts/',client:new AwsClient({region,service:"s3",accessKeyId,secretAccessKey,retries:1})}
}
export function GET(){return json({open:!!destination()})}
const fields=z.strictObject({
 name:z.string().trim().min(1).max(100),email:z.email().max(254),
 amount:z.string().regex(/^[1-9]\d{0,7}(\.\d{1,2})?$/),
 utr:z.string().trim().regex(/^[a-z0-9]{8,35}$/i).toUpperCase(),
 proof:z.file().min(1).max(4000000).mime(["image/png","image/jpeg","image/webp"])
})
export async function POST(req:NextRequest){
 try{
  if(!validOrigin(req))return json({error:"Invalid origin."},403)
  const store=destination()
  if(!store)return json({error:"Contributions are closed."},503)
  await limit("receipt",trustedIp(req),5,900)
  if(!req.headers.get("content-type")?.startsWith("multipart/form-data;")||!req.body)return json({error:"Expected a receipt form."},400)
  const reader=req.body.getReader(),parts:Uint8Array<ArrayBufferLike>[]=[]
  let size=0
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   size+=value.length
   if(size>4100000){await reader.cancel();return json({error:"Use a screenshot under 4 MB."},413)}
   parts.push(value)
  }
  const data=await new Response(Buffer.concat(parts),{headers:{"content-type":req.headers.get("content-type")!}}).formData().catch(()=>null)
  if(!data||[...data.keys()].length!==5)return json({error:"Complete all five fields."},400)
  const parsed=fields.safeParse(Object.fromEntries(data))
  if(!parsed.success)return json({error:"Check the amount, contact details, UTR and required screenshot."},400)
  const {proof,...info}=parsed.data
  const bytes=Buffer.from(await proof.arrayBuffer())
  const image=sharp(bytes,{limitInputPixels:24000000})
  const meta=await image.metadata().catch(()=>null)
  if(!meta||proof.type!=="image/"+meta.format||!["png","jpeg","webp"].includes(meta.format))
   return json({error:"Choose a valid PNG, JPEG or WebP screenshot."},400)
  const body=await image.rotate().resize({width:1800,height:2400,fit:"inside",withoutEnlargement:true}).webp({quality:90}).toBuffer().catch(()=>null)
  if(!body)return json({error:"Could not read this screenshot."},400)
  const id=randomUUID(),key=createHash("sha256").update(campaign.upi.toLowerCase()+":"+info.utr).digest("hex")
  const result=await store.client.fetch(store.url+key+".webp",{method:"PUT",redirect:"error",body:new Uint8Array(body),
   headers:{"Content-Type":"image/webp","If-None-Match":"*","x-amz-server-side-encryption":"AES256",
   "x-amz-meta-receipt":Buffer.from(JSON.stringify({...info,id,submitted:new Date().toISOString()})).toString("base64")}})
  if(result.status===412)return json({error:"That reference has already been submitted. Do not pay again."},409)
  if(!result.ok)throw Error()
  return json({id},201)
 }catch(e){
  if(e instanceof Failure)return json({error:e.message},e.status)
  return json({error:"Could not confirm receipt. Keep your UTR and retry later without paying again."},503)
 }
}
