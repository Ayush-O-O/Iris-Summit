import {AsyncLocalStorage} from 'node:async_hooks'
import {parse,serialize} from 'cookie'
const context=new AsyncLocalStorage()
export const cookies=()=>context.getStore()
export async function withCookies(request,fn){
  const input=new Map(Object.entries(parse(request.headers.get('cookie')||'')))
  const output=[]
  const jar={
    getAll:()=>Array.from(input,([name,value])=>({name,value})),
    set(name,value,options){
      input.set(name,value)
      output.push(serialize(name,value,options))
    }
  }
  const result=await context.run(jar,fn)
  const response=new Response(result.body,result)
  for(const value of output)response.headers.append('Set-Cookie',value)
  return response
}
