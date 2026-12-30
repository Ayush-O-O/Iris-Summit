import {cp,rm} from 'node:fs/promises'
await rm('dist',{force:true,recursive:true})
await cp('public','dist',{recursive:true})
await cp('site','dist',{recursive:true})

// The build runs in an ephemeral checkout. Bind only an explicitly configured bucket.
if (process.env.IRIS_DOCUMENT_BUCKET) {
  const {readFile,writeFile} = await import('node:fs/promises')
  const bucket_name = process.env.IRIS_DOCUMENT_BUCKET
  if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket_name)) throw Error('Invalid IRIS_DOCUMENT_BUCKET')
  const config = JSON.parse(await readFile('wrangler.jsonc','utf8'))
  config.r2_buckets = [...(config.r2_buckets || []).filter(r=>r.binding!=='IRIS_DOCUMENTS'),
    {binding:'IRIS_DOCUMENTS',bucket_name}]
  await writeFile('wrangler.jsonc',JSON.stringify(config,null,2)+'\n')
}
