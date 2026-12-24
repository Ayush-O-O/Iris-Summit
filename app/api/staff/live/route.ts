import {NextRequest} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {decodeJwt} from "jose";
import {base,key,sb} from "@/lib/supabase";
import {current,json,limit,Failure} from "../session";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(req:NextRequest){
 try{
  if(req.nextUrl.search||req.headers.get("sec-fetch-site")==="cross-site")return json({error:"Invalid request"},403);
  const session=await current(req);
  if(!session||session.mode!=="active")return json({error:"Sign in again"},401);
  const uid=decodeJwt(session.access).sub;
  if(!uid||!/^[0-9a-f-]{36}$/i.test(uid)||await sb("rpc/iris_portal_access",{portal:"staff"},session.access)!==true)return json({error:"Access denied"},403);
  await limit("realtime-connect",session.email,15,60);
  const client=createClient(base,key,{accessToken:async()=>session.access,auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const encoder=new TextEncoder();
  let finish=()=>{};
  const stream=new ReadableStream<Uint8Array>({
   start(controller){
    let closed=false;let channel:ReturnType<typeof client.channel>|undefined;
    let heartbeat:ReturnType<typeof setInterval>|undefined,timeout:ReturnType<typeof setTimeout>|undefined;
    const write=(s:string)=>{if(!closed){try{controller.enqueue(encoder.encode(s))}catch{finish()}}};
    finish=()=>{if(closed)return;closed=true;clearInterval(heartbeat);clearTimeout(timeout);req.signal.removeEventListener("abort",finish);if(channel)void client.removeChannel(channel).catch(()=>{}).finally(()=>client.realtime.disconnect());try{controller.close()}catch{}};
    req.signal.addEventListener("abort",finish,{once:true});
    if(req.signal.aborted){finish();return}
    // Keep stream under the serverless invocation limit. EventSource reconnects; it does not log out.
    timeout=setTimeout(finish,52000);
    heartbeat=setInterval(()=>write(": keepalive\n\n"),12000);
    write("retry: 2500\n\n");
    // The server holds the JWT; the browser receives change notifications only.
    channel=client.channel("iris:staff:"+uid)
      .on("postgres_changes",{event:"*",schema:"public",table:"iris_workspace_changes",filter:"member_id=eq."+uid},()=>write("event: changed\ndata: {}\n\n"))
      .subscribe(status=>{if(status==="SUBSCRIBED")write("event: ready\ndata: {}\n\n");else if(status==="CHANNEL_ERROR"||status==="TIMED_OUT"||status==="CLOSED")finish()});
   },
   cancel(){finish()}
  });
  return new Response(stream,{headers:{"Content-Type":"text/event-stream","Cache-Control":"private, no-cache, no-store, no-transform","X-Accel-Buffering":"no"}});
 }catch(e){return json({error:"Live updates unavailable"},e instanceof Failure?e.status:503)}
}
