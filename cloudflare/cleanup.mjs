import {storage} from '../portal/production/storage.mjs'
import {removeMedia} from '../portal/production/media.mjs'
import {b2Bucket} from '../portal/production/b2.mjs'

export async function cleanup(env,store=storage(env),send=fetch){
 const keys=await store.lifecycle('sweep')
 let failed=0
 for(const key of keys){
  try {
  if(!/^[a-f0-9-]{36}(\.(jpg|jpeg|png|webp))?$/.test(key))throw Error('Invalid cleanup key')
  if(key.includes('.'))await removeMedia(env,key,send)
  else await b2Bucket(env,send).remove(key)
  await store.lifecycle('complete',key)
  }catch(error){if(keys.length===1)throw error;failed++}
 }
 if(failed)throw Error(failed+" storage removals will retry")
}
