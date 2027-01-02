import {createClient} from '@supabase/supabase-js'
import {need} from './roles.mjs'

// Only server-side invitation OTPs. Never generate recovery or magic links here.
export function activationIssuer(env, limit, client = createClient) {
  return async (actor, email) => {
    need(email && email !== env.IRIS_OWNER?.toLowerCase(), 'Use normal email activation for this account.')
    await limit('activation-operator', actor, 12, 600)
    await limit('activation-recipient', email, 3, 600)
    const {auth} = client(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth:{persistSession:false, autoRefreshToken:false, detectSessionInUrl:false},
      global:{fetch:(url,init)=>fetch(url,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)})}
    })
    const {data,error} = await auth.admin.generateLink({type:'invite',email})
    if (error?.status === 429) need(false,'Too many requests. Please wait and try again.',429)
    const code = data?.properties?.email_otp
    need(!error && data?.properties?.verification_type === 'invite' &&
      data?.user?.email?.toLowerCase() === email && !data.user.email_confirmed_at &&
      !data.user.last_sign_in_at && typeof code === 'string' && /^\d{6,10}$/.test(code),
      'Cannot issue an invitation code. Check the invitation and use normal recovery for existing accounts.',422)
    return code
  }
}
