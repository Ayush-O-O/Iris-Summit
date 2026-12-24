import {NextRequest} from 'next/server'
import {staff} from '../handler'
import {readJson,Failure,json} from '../session'
import {z} from 'zod'
const routes=new Set(['login','mfa','logout','me','snapshot','members','members/add','members/toggle','members/reset','password/change','tasks','tasks/create','tasks/update','logs','logs/save','attendance','attendance/save','export','activate','recover/request','recover/confirm'])
export async function POST(req:NextRequest,ctx:{params:Promise<{action:string[]}>}){
 try{
 const parts=(await ctx.params).action;
 const portal=parts[0]==='ambassador'||parts[0]==='chair-scoring'?parts.shift()!:'staff';
 const path=parts.join('/');
 if(portal!=='staff'&&!['login','mfa','logout','me','password/change'].includes(path))return json({error:'Access denied'},403)
 if(!routes.has(path)||req.nextUrl.search)return json({error:'Invalid route'},400)
 return await staff(req,path,await readJson(req),portal)
 }catch(e){
 if(e instanceof Failure)return json({error:e.message},e.status)
 if(e instanceof z.ZodError||e instanceof SyntaxError)return json({error:'Check the supplied fields.'},400)
 return json({error:'Service unavailable. Try again.'},503)
 }
}
