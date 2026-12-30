// Supply a dedicated Supabase client and a server-issued short-lived token.
// Subscribe again on authentication, membership or event changes.
export async function listen(client, eventId, getToken, refresh) {
  if(!eventId) throw Error('Select an event')
  const {token,expiresAt}=await getToken()
  const remaining=expiresAt-Date.now()-5000
  if(!token || !(remaining>0 && remaining<=300000))throw Error('Fresh token required')
  await client.realtime.setAuth(token)
  const channel=client.channel('iris:event:'+eventId,{config:{private:true}})
  let pending,closed=false
  const stop=()=>{
    if(closed)return
    closed=true
    clearTimeout(timer);clearTimeout(pending)
    return client.removeChannel(channel)
  }
  const timer=setTimeout(stop,remaining)
  channel.on('broadcast',{event:'refresh'},()=>{
    if(closed || pending)return
    pending=setTimeout(()=>{pending=null;if(!closed)refresh()},250)
  }).subscribe(status=>{
    if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status))stop()
  })
  return stop
}
