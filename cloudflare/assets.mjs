import {cp,rm,readFile,writeFile,readdir} from 'node:fs/promises'
import sharp from 'sharp'
await rm('dist',{force:true,recursive:true})
await cp('public','dist',{recursive:true})
await cp('site','dist',{recursive:true})

// The build runs in an ephemeral checkout. Bind only an explicitly configured bucket.
if (process.env.IRIS_DOCUMENT_BUCKET) {
  const bucket_name = process.env.IRIS_DOCUMENT_BUCKET
  if(!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket_name)) throw Error('Invalid IRIS_DOCUMENT_BUCKET')
  const config = JSON.parse(await readFile('wrangler.jsonc','utf8'))
  config.r2_buckets = [...(config.r2_buckets || []).filter(r=>r.binding!=='IRIS_DOCUMENTS'),
    {binding:'IRIS_DOCUMENTS',bucket_name}]
  await writeFile('wrangler.jsonc',JSON.stringify(config,null,2)+'\n')
}

// Center the emblem within the portrait artwork and preserve contrast at tab size.
await sharp('public/assets/logo.webp')
  .extract({left:55,top:200,width:976,height:976})
  .resize(64,64).linear(1.65,-128).sharpen()
  .composite([{input:Buffer.from('<svg width="64" height="64"><circle cx="32" cy="32" r="32"/></svg>'),blend:'dest-in'}])
  .png().toFile('dist/iris-icon.png')

const icon = '<link rel="icon" type="image/png" sizes="64x64" href="/iris-icon.png">'
for (const file of await readdir('dist',{recursive:true})) {
  if (!file.endsWith('.html')) continue
  const path = 'dist/' + file
  const html = await readFile(path,'utf8')
  await writeFile(path,html.replace(/<title>/i,icon + '\n<title>'))
}
// Keep sealed previews separate from the rendered events index.
await cp('dist/events.html','dist/event-preview.html')
await import('./prerender.mjs')

// Fingerprint only the rendered pages in the public sitemap.
const {pages}=await import('./public-pages.mjs')
const {createHash}=await import('node:crypto')
const fingerprints={}
for(const [path,[file]] of Object.entries(pages)){
  const html=await readFile('dist/'+file+'.html')
  fingerprints[path]=createHash('sha256').update(html).digest('hex')
}
await writeFile('dist/indexnow-pages.json',JSON.stringify(fingerprints))
