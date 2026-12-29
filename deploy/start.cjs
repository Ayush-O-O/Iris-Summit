const config=require('./iris-runtime.json')
async function start(){
  const {defaultProvider}=require('@aws-sdk/credential-provider-node')
  const {AwsClient}=require('aws4fetch')
  const region=config.secretArn.split(':')[3]
  const client=new AwsClient({...await defaultProvider()(),region,service:'secretsmanager',retries:1})
  const response=await client.fetch('https://secretsmanager.'+region+'.amazonaws.com/',{
    method:'POST',headers:{'Content-Type':'application/x-amz-json-1.1','X-Amz-Target':'secretsmanager.GetSecretValue'},
    body:JSON.stringify({SecretId:config.secretArn}),signal:AbortSignal.timeout(6000)
  })
  if(!response.ok) throw Error()
  const secret=JSON.parse((await response.json()).SecretString)
  for(const key of ['IRIS_OWNER','SUPABASE_SECRET_KEY','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','R2_ACCOUNT_ID','R2_PRIVATE_BUCKET','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY']){
    if(typeof secret[key]!=='string'||!secret[key].trim())throw Error()
    process.env[key]=secret[key].trim()
  }
  if(!/^https:\/\/[a-z0-9.-]+\.upstash\.io$/i.test(process.env.UPSTASH_REDIS_REST_URL))throw Error()
  Object.assign(process.env,config.env,{HOSTNAME:'0.0.0.0',PORT:'3000'})
  require('./server.js')
}
start().catch(()=>{console.error('IRIS runtime configuration unavailable. Check compute role and secret fields.');process.exit(1)})
