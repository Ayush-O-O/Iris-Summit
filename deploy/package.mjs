import {cpSync,writeFileSync,mkdirSync,rmSync,existsSync,readdirSync,statSync} from 'node:fs'
import {createRequire} from 'node:module'
const env={}
for(const k of ['APP_ORIGIN','AMPLIFY_BACKEND_URL','SUPABASE_URL']){
 const v=process.env[k]
 if(!v||!v.startsWith('https://')||new URL(v).origin!==v)throw Error('Expected HTTPS origin for '+k)
 env[k]=v
}
env.AMPLIFY_BACKEND_PUBLISHABLE_KEY=process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const secretArn=process.env.IRIS_SECRET_ARN
if(!env.AMPLIFY_BACKEND_PUBLISHABLE_KEY||!/^arn:aws:secretsmanager:[a-z0-9-]+:\d{12}:secret:[a-zA-Z0-9/_+=.@-]+$/.test(secretArn))throw Error('Missing public auth configuration or runtime secret ARN')
if(process.argv.includes('--check'))process.exit(0)
const out='.amplify-hosting',compute=out+'/compute/default'
rmSync(out,{force:true,recursive:true})
mkdirSync(compute,{recursive:true})
cpSync('.next/standalone',compute,{recursive:true,filter:p=>!/(^|\/)\.env($|\.)/.test(p)})
cpSync('public',out+'/static',{recursive:true})
cpSync('.next/static',out+'/static/_next/static',{recursive:true})
cpSync('site',compute+'/site',{recursive:true})
cpSync('deploy/start.cjs',compute+'/start.cjs')
const require=createRequire(import.meta.url)
const visited=new Set()
function include(name,from){
 const src=from.resolve.paths(name).map(path=>path+'/'+name+'/package.json').find(existsSync)
 if(!src)throw Error('Missing module '+name)
 if(visited.has(src))return
 visited.add(src)
 const dir=src.slice(0,-13)
 if(!dir.startsWith(process.cwd()+'/node_modules/'))throw Error('Unexpected dependency path')
 cpSync(dir,compute+dir.slice(process.cwd().length),{recursive:true,dereference:true})
 for(const d of Object.keys(from(src).dependencies||{}))include(d,createRequire(src))
}
include('@aws-sdk/credential-provider-node',require)
cpSync('node_modules/aws4fetch',compute+'/node_modules/aws4fetch',{recursive:true})
writeFileSync(compute+'/iris-runtime.json',JSON.stringify({env,secretArn}))
const target={kind:'Compute',src:'default'}
writeFileSync(out+'/deploy-manifest.json',JSON.stringify({version:1,framework:{name:'next',version:require('next/package.json').version},computeResources:[{name:'default',runtime:'nodejs24.x',entrypoint:'start.cjs'}],routes:[{path:'/api/*',target},{path:'/*',target:{kind:'Static'},fallback:target}]}))
const bytes=readdirSync(compute,{recursive:true}).reduce((a,p)=>{const f=statSync(compute+'/'+p);return a+(f.isFile()?f.size:0)},0)
console.log('Compute bytes',bytes)
if(bytes>220000000||!existsSync(compute+'/server.js'))throw Error('Invalid compute bundle')
