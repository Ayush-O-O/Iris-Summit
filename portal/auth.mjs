import {createServerClient} from '@supabase/ssr'
import {need} from './api/roles.mjs'

export function authClient(env, jar) {
  const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,APP_ORIGIN:origin}=env
  need(url && key && origin && (env.IRIS_AUTH_STAGE==='isolated' || (env.IRIS_AUTH_STAGE==='iris-reset' && url==='https://welbavmpojawhgdcnqmr.supabase.co')),'Portal authentication is not configured.',503)
  const loopback = s => /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(s)
  const secure=origin.startsWith('https://')
  const localDev=env.NODE_ENV==='development' && loopback(origin)
  need((secure || localDev) && (url.startsWith('https://') || (localDev && loopback(url))),
    'Use HTTPS outside local development.',503)
  const client=createServerClient(url,key,{
    cookieOptions:{name:secure?'__Host-iris-stage':'iris-stage'},
    cookies:{
      getAll:()=>jar.getAll(),
      setAll:entries=>{
        for(const {name,value,options} of entries)
          jar.set(name,value,{...options,path:'/',httpOnly:true,sameSite:'lax',secure})
      }
    },
    global:{fetch:(url,init)=>fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(10000)})}
  })
  return client.auth
}
export async function verifiedIdentity(auth){
  const {data,error}=await auth.getUser()
  need(!error && data?.user?.id,'Please sign in.',401)
  const u=data.user
  need(u.email_confirmed_at && u.email && !u.is_anonymous,'Verify your email to continue.',403)
  return {subject:u.id,email:u.email.toLowerCase()}
}
