// EventSource carries no role or record data. Reconnect with fresh cookies.
export function watchEvent(id,refresh,Source=globalThis.EventSource,connected=()=>{}){
  if(!id || !Source)return
  let source, retry, pending, closed=false, delay=3000
  const schedule=()=>{
    if(closed || pending)return
    pending=setTimeout(()=>{pending=null;if(!closed)refresh()},300)
  }
  function connect(){
    if(closed)return
    const current=source=new Source('/api/live?event='+encodeURIComponent(id))
    current.addEventListener('ready',()=>{
      if(closed || current!==source)return
      connected(true)
      delay=3000
      schedule() // catch writes made between the last read and the successful join
    })
    current.addEventListener('refresh',()=>{if(current===source)schedule()})
    current.onerror=()=>{
      if(closed || current!==source)return
      connected(false)
      current.close()
      source=null
      retry=setTimeout(connect,delay+Math.random()*1000)
      delay=Math.min(60000,delay*2)
    }
  }
  connect()
  return ()=>{
    closed=true
    clearTimeout(retry)
    clearTimeout(pending)
    source?.close()
  }
}
