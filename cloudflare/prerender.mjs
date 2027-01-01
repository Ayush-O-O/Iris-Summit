import {createElement} from 'react'
import {renderToString} from 'react-dom/server'
import 'tsx'
import {readFile,writeFile} from 'node:fs/promises'
import {pages,publicOrigin as origin} from './public-pages.mjs'
import sharp from 'sharp'

const {App}=await import('../frontend/src/main.tsx')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const logo=origin+'/iris-emblem.png'
const image=origin+'/iris-summit.png'
const org={'@type':'Organization','@id':origin+'/#organization',name:'IRIS Summit',url:origin+'/',logo,
  email:'contact@irissummit.online',sameAs:['https://www.instagram.com/iris_summit_27/']}
const site={'@type':'WebSite','@id':origin+'/#website',name:org.name,url:org.url,
  inLanguage:'en',alternateName:['IRIS MUN',new URL(origin).hostname],publisher:{'@id':org['@id']}}
const emblem=await sharp('public/assets/logo.webp').extract({left:55,top:200,width:976,height:976})
  .resize(512,512).png().toBuffer()
await writeFile('dist/iris-emblem.png',emblem)
const card=Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
<rect width="1200" height="630" fill="#f7e7ce"/><rect x="32" y="32" width="1136" height="566" fill="none" stroke="#aa6e63" stroke-width="2"/>
<path d="M445 205h612" stroke="#b67876" stroke-width="3"/>
<text x="441" y="328" font-family="serif" font-weight="bold" font-size="92" fill="#241f25">IRIS Summit</text>
<text x="447" y="401" font-family="sans-serif" font-size="32" letter-spacing="4" fill="#813944">MODEL UNITED NATIONS</text></svg>`)
await sharp(card).composite([{input:await sharp(emblem).resize(320).png().toBuffer(),left:83,top:155}]).png().toFile('dist/iris-summit.png')
for(const [path,[file,title,description,type='WebPage']] of Object.entries(pages)){
  const url=origin+path
  const page={'@type':type,'@id':url+'#page',name:title,description,url,inLanguage:'en',
    isPartOf:{'@id':site['@id']},about:{'@id':org['@id']}}
  const graph=path==='/'?[org,site,page]:[org,page]
  if(path!=='/'){
    const trail={'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[
      {'@type':'ListItem',position:1,name:org.name,item:org.url},
      {'@type':'ListItem',position:2,name:title.split(' | ')[0],item:url}]}
    graph.push(trail)
    page.breadcrumb={'@id':trail['@id']}
  }
  const tags={type:'website',site_name:org.name,title,description,url,image,'image:width':'1200','image:height':'630','image:alt':'IRIS Summit — Model United Nations'}
  const head=[
    '<title>'+escape(title)+'</title>',
    '<link rel="canonical" href="'+url+'">',
    '<meta name="description" content="'+escape(description)+'">',
    ...Object.entries(tags).map(([k,v])=>'<meta property="og:'+k+'" content="'+escape(v)+'">'),
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')+'</script>'
  ]
  let resources=''
  const body=renderToString(createElement(App,{path})).replace(/^(?:<link [^>]*>)+/,links=>{resources=links;return ''})
  const target='dist/'+file+'.html'
  const html=(await readFile(target,'utf8'))
    .replace(/<meta name="description"[^>]*>/g,'')
    .replace(/<title>.*?<\/title>/,()=>head.join('\n'))
    .replace('</head>',()=>resources+'</head>')
    .replace('<div id="root"></div>',()=>'<div id="root">'+body+'</div>')
    .replace(/<noscript>.*?<\/noscript>/,'')
  if(!html.includes('<main') || html.split('<h1').length!==2 || !html.includes('rel="canonical"'))throw Error('Invalid public page '+path)
  await writeFile(target,html)
}
