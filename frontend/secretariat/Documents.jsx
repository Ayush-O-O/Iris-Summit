import React, {useEffect, useRef, useState} from 'react'
import {titles, wording, layoutFor} from '../../portal/api/designs.mjs'
import {draw} from './documentArt'
import logo from './logo.webp'
import './documents.css'

function Sheet({data, src, printable=false, onPlace}) {
  const canvas=useRef(null)
  const [ready,setReady]=useState(false), [error,fail]=useState('')
  useEffect(()=>{
    let live=true
    setReady(false)
    fail('')
    const img=new Image()
    img.onload=()=>{
      if(!live)return
      try{
        draw(canvas.current, data, src?img:null, img)
        setReady(true)
      }catch(e){fail(e.message)}
    }
    img.onerror=()=>live && fail('Could not load the artwork. Check private storage and refresh.')
    img.src=src || logo
    return ()=>{live=false}
  },[data,src])
  return <>
    {error && <p role="alert">{error}</p>}
    {!ready && !error && <p role="status">Preparing preview…</p>}
    <canvas ref={canvas} className="stationery" aria-label={data.type+' for '+data.name}
      hidden={!ready} onClick={onPlace} />
    {printable && ready && <>
      <style>{'@page {size:A4 '+(canvas.current.width>canvas.current.height?'landscape':'portrait')+';margin:0}'}</style>
      <button className="primary" onClick={()=>window.print()}>Print / Save PDF</button>
    </>}
  </>
}
export function DocumentView({record:r,fileUrl}){
  const {edition,artwork,layout}=r.design
  return <Sheet printable src={artwork && fileUrl(artwork)} data={{
    type:r.title, name:r.meta, body:r.details.Text, date:r.details.Issued,
    reference:r.status, edition, layout,
  }}/>
}
const labels={name:'Recipient name',body:'Document text',founder:'Harsh Aditya',president:'Vaibhavi Singh',date:'Issue date',reference:'Document ID'}
export function Designer({designs,edition,fileUrl}){
  const [type,select]=useState(Object.keys(titles)[0])
  return <>
    <label>Design for
      <select value={type} name="type" onChange={e=>select(e.target.value)}>
        {Object.keys(titles).map(t=><option key={t}>{t}</option>)}
      </select>
    </label>
    <Editor key={type} type={type} edition={edition} saved={designs.find(d=>d.type===type)} fileUrl={fileUrl}/>
  </>
}
function Editor({type,edition,saved,fileUrl}){
  const [layout,update]=useState(saved?.layout || layoutFor(type))
  const [body,write]=useState(saved?.body || wording[type])
  const [field,choose]=useState('name')
  const [image,upload]=useState(null)
  useEffect(()=>()=>{if(image)URL.revokeObjectURL(image)},[image])
  function move(values){update({...layout,[field]:values})}
  function place(e){
    const b=e.currentTarget.getBoundingClientRect()
    move([Math.round((e.clientX-b.left)*100/b.width),Math.round((e.clientY-b.top)*100/b.height),layout[field][2]])
  }
  return <div className="template-grid">
    <div>
      <p>Sample preview · Click the artwork to place the selected field.</p>
      <Sheet src={image || (saved?.file && fileUrl(saved.file))} onPlace={place} data={{
        type,edition,layout,name:'Aarav Sharma',date:'30 Dec 2026',reference:'CERT-PREVIEW',
        body:body.replaceAll('{name}','Aarav Sharma').replaceAll('{event}',edition).replaceAll('{roles}','Outreach'),
      }}/>
    </div>
    <div>
      <label>Background artwork · PNG, JPEG or WebP up to 5 MB
        <input type="file" name="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
          const f=e.target.files[0]
          upload(f?URL.createObjectURL(f):null)
        }}/>
      </label>
      <p>Leave empty to keep the current design. Upload blank stationery without personal details.</p>
      <label>Field
        <select value={field} onChange={e=>choose(e.target.value)}>
          {Object.entries(labels).map(([key,name])=><option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <div className="template-controls">
        {['Left %','Top %','Size'].map((title,i)=><label key={title}>{title}
          <input type="number" step="0.05" min={i===2&&field==='name'?1:0}
            max={i<2?100:['founder','president'].includes(field)?40:9}
            value={layout[field][i]} onChange={e=>move(layout[field].map((n,j)=>i===j?Number(e.target.value):n))}/>
        </label>)}
      </div>
      <p>Set size to zero to hide a field already printed on the design. The recipient name stays visible.</p>
      <label>Approved wording
        <textarea rows="6" required name="body" maxLength={900} value={body} onChange={e=>write(e.target.value)}/>
      </label>
      <p>Use {'{event}'} and {'{name}'} for automatic details. Review spacing before saving. Only future documents change.</p>
      <input type="hidden" name="layout" value={JSON.stringify(layout)}/>
    </div>
  </div>
}
