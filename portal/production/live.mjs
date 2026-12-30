import {need} from '../api/roles.mjs'

// Keep both session tokens on the server. Only fixed, empty signals cross to the UI.
export async function live(req, env, auth, identity, Socket = WebSocket) {
  const event = new URL(req.url).searchParams.get('event')
  need(req.method === 'GET' && /^[\w-]{1,80}$/.test(event || ''), 'Select an event.', 400)
  need(req.headers.get('accept')?.includes('text/event-stream') &&
    (!req.headers.has('origin') || req.headers.get('origin') === env.APP_ORIGIN))
  const {data,error} = await auth.getSession()
  const session = data?.session
  const lifetime = Math.min(240000,Number(session?.expires_at)*1000-Date.now()-5000)
  need(!error && session?.access_token && session.user?.id === identity.subject && lifetime > 1000,
    'Refresh your session.',401)
  const endpoint = new URL('/realtime/v1/websocket',env.SUPABASE_URL)
  need(endpoint.protocol === 'https:')
  endpoint.protocol = 'wss:'
  endpoint.searchParams.set('apikey',env.SUPABASE_PUBLISHABLE_KEY)
  endpoint.searchParams.set('vsn','1.0.0')
  const topic = 'realtime:iris:event:' + event
  const encoder = new TextEncoder()
  let stop
  const stream = new ReadableStream({
    start(controller) {
      const socket = new Socket(endpoint.href)
      let joined=false,closed=false,heartbeat,waiting,serial=1
      const expiry = setTimeout(()=>stop(),lifetime)
      const timeout = setTimeout(()=>stop(),10000)
      stop = (cancelled=false)=>{
        if(closed)return
        closed=true
        clearTimeout(timeout)
        clearTimeout(expiry)
        clearInterval(heartbeat)
        req.signal.removeEventListener('abort',abort)
        try {socket.close(1000,'refresh')} catch {}
        if(!cancelled)controller.close()
      }
      const abort=()=>stop()
      function push(message){
        if(controller.desiredSize < -8)return stop()
        controller.enqueue(encoder.encode(message))
      }
      function send(frame){
        try {socket.send(JSON.stringify(frame))} catch {stop()}
      }
      socket.addEventListener('open',()=>{
        if(closed){try{socket.close()}catch{};return}
        send({topic,event:'phx_join',ref:'1',join_ref:'1',payload:{
          access_token:session.access_token,
          config:{private:true,broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[]}
        }})
      })
      socket.addEventListener('message',({data})=>{
        if(closed || typeof data!=='string')return
        let frame
        try {frame=JSON.parse(data)} catch {return}
        if(frame?.topic==='phoenix' && frame.event==='phx_reply' && frame.ref===waiting &&
          frame.payload?.status==='ok'){waiting=null;return}
        if(frame?.topic!==topic)return
        if(['phx_error','phx_close'].includes(frame.event))return stop()
        if(!joined && frame.event==='phx_reply' && frame.ref==='1'){
          if(frame.payload?.status!=='ok')return stop()
          clearTimeout(timeout)
          joined=true
          push('event: ready\ndata: {}\n\n')
          heartbeat=setInterval(()=>{
            if(waiting)return stop()
            waiting=String(++serial)
            send({topic:'phoenix',event:'heartbeat',payload:{},ref:waiting})
            if(!closed)push(': keepalive\n\n')
          },20000)
        } else if(joined && frame.event==='broadcast' && frame.payload?.event==='refresh'){
          push('event: refresh\ndata: {}\n\n')
        }
      })
      for(const name of ['close','error'])socket.addEventListener(name,abort)
      req.signal.addEventListener('abort',abort,{once:true})
      if(req.signal.aborted)stop()
    },
    cancel(){stop(true)}
  })
  return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'private, no-store, no-transform'}})
}
