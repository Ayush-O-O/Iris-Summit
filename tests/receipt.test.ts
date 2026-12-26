import test from "node:test"
import assert from "node:assert/strict"
import {NextRequest} from "next/server"
import sharp from "sharp"
import {POST,GET} from "../app/api/contributions/route"
import campaign from "../frontend/campaign.json"
test("proof is required and stored only through the private endpoint",async()=>{
 const original=global.fetch
 const config={...campaign}
 const env={...process.env}
 try{
 Object.assign(process.env,{NODE_ENV:"test",APP_ORIGIN:"http://localhost",IRIS_DONATIONS_OPEN:"false",IRIS_RECEIPT_BUCKET:"example-private",IRIS_RECEIPT_REGION:"ap-south-1",IRIS_RECEIPT_KEY:"testing",IRIS_RECEIPT_SECRET:"testing",UPSTASH_REDIS_REST_TOKEN:"",KV_REST_API_TOKEN:""})
 assert.equal((await GET().json()).open,false)
 Object.assign(campaign,{upi:"test@example",qr:"/test.png"})
 process.env.IRIS_DONATIONS_OPEN="true"
 assert.equal((await GET().json()).open,true)
 const form=new FormData()
 for(const [k,v] of Object.entries({name:"Tester",email:"test@example.com",amount:"500",utr:"123456789012"}))form.set(k,v)
 const send=()=>POST(new NextRequest("http://localhost/api/contributions",{method:"POST",headers:{origin:"http://localhost"},body:form}))
 assert.equal((await send()).status,400)
 form.set("proof",new File(["invalid"],"bad.png",{type:"image/png"}))
 assert.equal((await send()).status,400)
 const png=await sharp({create:{width:100,height:100,channels:3,background:"white"}}).png().toBuffer()
 form.set("proof",new File([new Uint8Array(png)],"test.png",{type:"image/png"}))
 let writes=0
 global.fetch=async input=>{
  const request=input as Request
  assert.equal(request.headers.get("if-none-match"),"*")
  assert.equal(request.headers.get("content-type"),"image/webp")
  assert.equal(JSON.parse(Buffer.from(request.headers.get("x-amz-meta-receipt")!,"base64").toString()).utr,"123456789012")
  return new Response("",{status:writes++?412:200})
 }
 assert.equal((await send()).status,201)
 assert.equal((await send()).status,409)
 }finally{global.fetch=original;Object.assign(campaign,config);process.env=env}
})
