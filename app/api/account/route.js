import {cookies} from 'next/headers'
import {z} from 'zod'
import {authClient} from '../../../portal/auth.mjs'
import {json,failure} from '../../../portal/api/service.mjs'
import {need} from '../../../portal/api/roles.mjs'
import {readJson,limit} from '../../../lib/security'
export const runtime='nodejs'
const login=z.email().max(254).toLowerCase()
const password=z.string().min(8).max(128)
const schema=z.discriminatedUnion('mode',[
  z.object({mode:z.literal('send'),login}),
  z.object({mode:z.literal('activate'),login,password,technician:z.literal('yes').optional(),code:z.string().trim().regex(/^\d{6,10}$/)}),
  z.object({mode:z.literal('login'),login,password}),
  z.object({mode:z.literal('logout')})
])
function check(result){
  if(result.error?.status===429)need(false,'Too many attempts. Please wait and try again.',429)
  if(result.error?.status>=500)need(false,'Sign-in service unavailable.',503)
  need(!result.error,'Check your email, password or code and try again.',401)
}
export async function POST(req){
  try {
    need(req.headers.get('x-iris')==='portal')
    const v=schema.parse(await readJson(req))
    const jar=await cookies()
    const auth=authClient(process.env,jar)
    if(v.mode==='logout'){
      check(await auth.signOut({scope:'local'}))
      return json({ok:true})
    }
    const email=v.login
    await limit('account-'+v.mode,email,v.mode==='send'?3:10,600)
    if(v.mode==='send'){
      check(await auth.signInWithOtp({email,options:{shouldCreateUser:true}}))
      return json({message:'Enter the code from your email and choose a new password.'})
    }
    if(v.mode==='login'){
      check(await auth.signInWithPassword({email,password:v.password}))
    }else{
      // Stage the OTP session in memory until the password update succeeds.
      const pending=new Map()
      const temp=authClient(process.env,{
        getAll:()=>[...pending.values()],
        set:(name,value,options)=>pending.set(name,{name,value,options})
      })
      const verified=await temp.verifyOtp({type:v.technician ? 'invite' : 'email',email,token:v.code})
      check(verified)
      need(verified.data?.user?.email_confirmed_at && verified.data.user.email?.toLowerCase()===email,'Verification failed.',401)
      const update=await temp.updateUser({password:v.password})
      need(!update.error,'Password update failed. Request a fresh code and use a different password.',422)
      const session=(await temp.getSession()).data.session
      need(session,'Please sign in again.',401)
      check(await auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token}))
    }
    return json({ok:true})
  }catch(e){
    if(e instanceof z.ZodError || e instanceof SyntaxError)return json({error:'Check your email, password or code.'},400)
    return failure(e)
  }
}
