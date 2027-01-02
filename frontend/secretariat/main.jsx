import scan from 'jsqr'
import {verificationQR,paymentQR} from "./verificationQR"
import TeamOrder from './TeamOrder.jsx'
import RegistrationBuilder from './RegistrationBuilder.jsx'
import { watchEvent } from './live.mjs'
import { DocumentView, Designer } from './Documents'
import Capacity from './Capacity.jsx'
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'

const paths = [
  'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q7 3 0 7m2 4q4 1 4 6',
  'M20 12v7q0 2-2 2H5q-2 0-2-2V6q0-2 2-2h10 M8 11l4 4L22 4',
  'M5 3h14v18H5z M9 8h6M9 12h6M9 16h3',
  'M20 9V6H5a2 2 0 0 1 0-4h12 M3 4v14q0 2 2 2h15v-5 M21 10h-6v5h6z',
  'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2',
  'M12 5v14M5 12h14',
  'M5 12h14m-6-6 6 6-6 6',
  'M5 6h14M5 12h14M5 18h14',
  'M6 6l12 12M6 18 18 6',
  'M4 5h16v16H4z M4 10h16M8 3v4m8-4v4',
  'M4 12l5 5L20 6',
  'M6 9l6 6 6-6',
]
function Icon({ i }) {
  return (
    <svg
      aria-hidden="true"
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[i]} />
    </svg>
  )
}
import logo from './logo.webp'
import { useEffect, useRef } from 'react'
const headers = { 'X-Iris': 'portal' }
async function api(url, body, tag) {
  const res = await fetch(
    url,
    body ? { method: 'POST', headers, body } : { cache: 'no-store', headers: tag ? {'X-Iris-View':tag} : undefined },
  )
  if (tag && res.status === 204) return null
  const data = await res.json()
  if (!res.ok)
    throw Object.assign(Error(data.error || 'Request failed'), {
      status: res.status,
      local: data.local,
    })
  return data
}
const account = (v) => api('/api/account', new Blob([JSON.stringify(v)], {type:'application/json'}))
const icon = (k) =>
  /Member|profile|roster|application|assador/i.test(k)
    ? 1
    : /Finance|Expense|Ledger|fund|Carry|Sponsorship/i.test(k)
      ? 4
      : /task|attend|desk|assign/i.test(k)
        ? 2
        : /event|meeting/i.test(k)
          ? 10
          : /Audit|Infra/i.test(k)
            ? 5
            : /Overview|committee/i.test(k)
              ? 0
              : 3
function Login({ change = false, done }) {
  const [mode, set] = useState(() => change || new URLSearchParams(location.search).get('mode') === 'activate' ? 'activate' : 'login'),
    [message, msg] = useState(''),
    [visible, show] = useState(false),
    [busy, wait] = useState(false)
  const [technician, setTechnicianCode] = useState(false)
  const [attempts, setAttempts] = useState({email:'', count:0})
  async function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget),
      action = e.nativeEvent.submitter?.value || mode
    if (action === 'send') {
      const address = String(f.get('login')).trim().toLowerCase()
      if (!e.currentTarget.elements.login.reportValidity()) return
      setAttempts(old => ({email:address, count:old.email === address ? old.count + 1 : 1}))
    }
    wait(action)
    msg('')
    try {
      const data = await account({ ...Object.fromEntries(f), mode: action })
      if (data.message) msg(data.message)
      else {
        if (!change && new URLSearchParams(location.search).get('mode') === 'activate') {
          const url = new URL(location.href)
          url.searchParams.delete('mode')
          history.replaceState(history.state, '', url)
        }
        done()
      }
    } catch (e) {
      msg(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form onSubmit={submit} aria-busy={!!busy}>
      <h1>
        {change
          ? 'Change password'
          : mode === 'login'
            ? 'Welcome back.'
            : 'Activate or reset'}
      </h1>
      {!change && (
        <div className="tabs">
          {['login', 'activate'].map((m) => (
            <button
              key={m}
              type="button"
              disabled={!!busy}
              aria-pressed={m === mode}
              onClick={() => {
                set(m)
                msg('')
              }}
            >
              {m === 'login' ? 'Sign in' : 'Activate'}
            </button>
          ))}
        </div>
      )}
      <label>Email address
        <input type="email" name="login" autoComplete="email" required readOnly={!!change} defaultValue={change || ""}
          onChange={e => {if (attempts.email !== e.target.value.trim().toLowerCase()) setAttempts({email:'',count:0})}} />
      </label>
      {mode === 'activate' && (
        <>
          {!technician && <button
            className="request"
            value="send"
            disabled={!!busy}
            formNoValidate
          >
            {busy === 'send' ? 'Sending code…' : 'Send or resend code'}
          </button>}
          {attempts.count >= 2 && <p role="status" style={{overflowWrap:'anywhere'}}>
            Still waiting after two tries? <a href="tel:+917739433709">Call +91 77394 33709</a>,{' '}
            <a href="https://wa.me/917739433709" target="_blank" rel="noopener noreferrer">WhatsApp us</a>{' '}
            or email <a href="mailto:contact@irissummit.online">contact@irissummit.online</a>.
            Never share your password or an email code with support.
          </p>}
          {!change && <label className="check">
            <input type="checkbox" name="technician" value="yes" checked={technician}
              onChange={e => setTechnicianCode(e.target.checked)} />
            I have a technician code for my first activation
          </label>}
          <label>
            {technician ? 'Technician activation code' : 'Verification code'}
            <input required name="code" autoComplete="one-time-code" inputMode="numeric" />
          </label>
        </>
      )}
      <label>
        {mode === 'login' ? 'Password' : 'New password'}
        <input
          type={visible ? 'text' : 'password'}
          name="password"
          minLength={8}
          maxLength={128}
          required
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={visible}
          onChange={() => show(!visible)}
        />
        Show password
      </label>
      {message && <p role="alert">{message}</p>}
      <button className="primary" disabled={!!busy}>
        {busy === 'login' ? 'Signing in…' : busy === 'activate' ? 'Verifying…' : change
          ? 'Change password'
          : mode === 'login'
            ? 'Sign in'
            : 'Verify and continue'}
      </button>
      {mode === 'login' && (
        <button
          type="button"
          className="request"
          onClick={() => {
            set('activate')
            msg('')
          }}
        >
          Forgot password?
        </button>
      )}
      {!change && (
        <a href="mailto:contact@irissummit.online">Contact IRIS support</a>
      )}
    </form>
  )
}
const pairs = (a) => a.map((o) => (Array.isArray(o) ? o : [o, o]))
async function checkQR(file, upi) {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const {data, width, height} = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = scan(data, width, height)?.data
    if (!/^upi:\/\/pay\?/i.test(code || '')) throw Error('Choose a clear, static UPI payment QR image.')
    const params = new URL(code).searchParams
    const ids = params.getAll('pa')
    if (ids.length !== 1 || !/^[a-z0-9._-]{2,128}@[a-z0-9.-]{2,64}$/i.test(ids[0]))
      throw Error('Choose a QR containing one valid UPI ID.')
    if ([...params.keys()].some(k => ['am','mam','exp','expireafter','url'].includes(k.toLowerCase()) || (k.toLowerCase()==='pa' && k!=='pa')) ||
        params.getAll('cu').some(x=>x!=='INR'))
      throw Error('Choose a static INR QR without a fixed amount or expiry.')
    if (upi !== undefined && ids[0].toLowerCase() !== upi.trim().toLowerCase())
      throw Error('The IDs do not match. Confirm the payment destination with Finance before saving.')
    return ids[0]
  } finally { bitmap.close() }
}

function PaymentPanel({info, fileUrl, controls}) {
  const [copied, setCopied] = useState('')
  const {admin, accepting, payee, upi, key, enabled, fee} = info
  if (admin && info.free) return (
    <section><h2>Free registration</h2><p>No payment is required.</p>
      <div className="actions">{controls}</div>
    </section>
  )
  const title = admin ? 'Registration payments' : accepting ? 'Pay by UPI' : 'Payments closed'
  return (
    <section aria-label={title} style={{borderTop:'3px solid var(--rose)',overflowWrap:'anywhere'}}>
      <div style={{display:'flex',alignItems:'center',gap:20,flexWrap:'wrap'}}>
        {key && <img alt="UPI payment QR" src={fileUrl({key})} style={{width:184,maxWidth:'100%',height:'auto',background:'white',borderRadius:10,padding:8}}/>}
        <div style={{flex:'1 1 230px',minWidth:0}}>
          <small>{admin ? accepting ? 'Accepting payments' : enabled ? 'Approved · payments closed' : key ? 'Draft · payments closed' : 'Setup pending' : 'Delegate registration'}</small>
          <h2>{title}</h2>
          {!key && <p>{admin ? 'Add the payee name, UPI ID and a static QR when ready. Saving a draft keeps payments closed.' : 'Wait for registration to open before sending any money.'}</p>}
          {key && <>
            <p>Event fee · {fee}</p>
            <strong>{payee}</strong>
            <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap',marginBlock:8}}>
              <code>{upi}</code>
              <button className="outline" onClick={async()=>{
                try {await navigator.clipboard.writeText(upi);setCopied('Copied')}
                catch {setCopied('Select and copy the ID manually.')}
              }}>Copy UPI ID</button>
              <span role="status">{copied}</span>
            </div>
            <p>{admin ? 'Check the payee in your UPI app without sending money. Approving UPI and publishing registration are separate steps.' :
              'Scan or copy the ID. Verify the payee in your app and use your approved fee. Keep the transaction ID and receipt for the registration form. Finance reviews each payment.'}</p>
          </>}
        </div>
      </div>
      {admin && <div className="actions" style={{marginTop:16}}>{controls}</div>}
    </section>
  )
}

function PortraitField({f,original}) {
  const [preview,setPreview]=useState('')
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview)},[preview])
  return <label>{f.label} {f.optional?'(optional)':''}
    {(preview||original) && <img src={preview||original} style={{width:128,height:160,objectFit:'contain'}} alt="Portrait preview"/>}
    <input name="file" required={!f.optional} type="file" accept="image/jpeg,image/png,image/webp"
      onChange={e=>setPreview(e.target.files[0]?URL.createObjectURL(e.target.files[0]):'')}/>
  </label>
}

async function publicPortrait(file,limit){
  const img=await createImageBitmap(file)
  try{
    const scale=Math.min(1,limit/Math.max(img.width,img.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(img.width*scale))
    canvas.height=Math.max(1,Math.round(img.height*scale))
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.91))
    if(!blob)throw Error('Choose a smaller portrait.')
    return new File([blob],'portrait.webp',{type:blob.type})
  }finally{img.close()}
}

function LongDropdown({f}) {
  const [selected,setSelected]=useState(f.value)
  const index=f.type.indexOf(selected)
  return <div style={{minWidth:0,overflowWrap:'anywhere',marginBottom:18}}>
    <label>{f.label}{f.optional?' (optional)':''}
      <select name={f.key} required={!f.optional} value={selected}
        onChange={e=>setSelected(e.target.value)} style={{maxWidth:'100%',minWidth:0}}>
        <option value="">Select…</option>
        {f.type.map((option,i)=><option key={i} value={option}>
          {i+1}. {option.length>65?option.slice(0,62)+'…':option}
        </option>)}
      </select>
    </label>
    {selected && <p aria-live="polite">{index+1}. {selected}</p>}
    <details>
      <summary>Read all {f.type.length} options in full</summary>
      <ol style={{paddingLeft:24}}>{f.type.map((option,i)=>
        <li key={i} style={{marginBottom:12}}>{option}</li>)}</ol>
    </details>
  </div>
}

function DetailRows({field}){
  const [rows,change]=useState(()=>JSON.parse(field.value||'[]'))
  const faq=field.key==='faq'
  return <fieldset><legend>{field.label}</legend>
    <input type="hidden" name={field.key} value={JSON.stringify(rows)}/>
    {rows.map((pair,i)=><div key={i}>
      {pair.map((value,j)=>{
        const Control=j?'textarea':'input'
        return <label key={j}>{faq?(j?'Answer':'Question'):(j?'Text':'Label')}
          <Control required value={value} maxLength={j?1600:100} onChange={e=>
            change(rows.map((r,n)=>n===i?r.map((x,k)=>k===j?e.target.value:x):r))}/>
        </label>
      })}
      <button type="button" onClick={()=>change(rows.filter((_,n)=>i!==n))}>Remove</button>
    </div>)}
    <button type="button" disabled={rows.length>=24} onClick={()=>change([...rows,['','']])}>+ Add {faq?'question':'field'}</button>
  </fieldset>
}
function UpiFields({fields,clear}) {
  const [generate,setGenerate]=useState(false)
  const [entered,setEntered]=useState(fields.find(f=>f.key==='upi')?.value || '')
  const [qr,setQR]=useState({})
  const revision=React.useRef(0)
  const match=qr.id && qr.id.toLowerCase()===entered.trim().toLowerCase()
  async function changed(e){
    const input=e.target
    if(!['upi','file'].includes(input.name))return
    clear('')
    setEntered(input.form.elements.namedItem('upi').value)
    if(input.name!=='file')return
    const token=++revision.current
    const file=input.files[0]
    if(!file)return setQR({})
    if(file.size>5242880)return setQR({error:'Choose a file up to 5 MB.'})
    setQR({loading:true})
    try{
      const id=await checkQR(file)
      if(token===revision.current)setQR({id})
    }catch(error){
      if(token===revision.current)setQR({error:error instanceof DOMException?'Could not open the image. Try a clear PNG or JPEG.':error.message})
    }
  }
  return <div onChange={changed}>
    {fields.filter(f=>f.key!=='file').map(f=><Field key={f.key} f={f}/>)}
    <label className="check">
      <input type="checkbox" name="generateQR" checked={generate} onChange={e=>{
        ++revision.current
        setQR({})
        clear('')
        setGenerate(e.target.checked)
      }}/>
      Use entered UPI ID and generate a new QR
    </label>
    {generate ? <p>A new QR for <strong>{entered.trim() || 'the ID above'}</strong> will replace the current QR when you save. Confirm the ID with Finance first.</p>
      : <Field f={fields.find(f=>f.key==='file')}/>}
    <div aria-live="polite">
      {qr.loading && <p>Reading the QR on this device…</p>}
      {qr.error && <p role="alert">{qr.error}</p>}
      {qr.id && <div style={{padding:14,border:'1px solid currentColor',borderRadius:10,marginBottom:14,overflowWrap:'anywhere'}}>
        <strong>{match?'UPI IDs match':entered.trim()?'UPI IDs differ':'Check the QR destination'}</strong>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(175px,1fr))',gap:12,marginBlock:12}}>
          <div>Entered ID<br/><bdi>{entered.trim() || 'Not entered'}</bdi></div>
          <div>ID in the QR<br/><bdi>{qr.id}</bdi></div>
        </div>
        {match?'Confirm the recipient in your UPI app before enabling payments.':'Ask Finance to confirm the exact ID. If the entered ID is correct, upload a matching QR. Otherwise, correct the ID above after confirmation.'}
      </div>}
    </div>
  </div>
}

function Field({ f }) {
  if(['pageFields','directoryFields','sealFields','faq'].includes(f.key))return <DetailRows field={f}/>
  const { type: t, key: k, label: l, value: v, optional: o } = f,
    common = { required: !o, name: k, defaultValue: v }
  if (/^question\d+$/.test(k) && Array.isArray(t) && t.some(o=>o.length>65))
    return <LongDropdown f={f}/>
  if (t==='hidden') return <input type="hidden" name={k} value={v}/>
  if (t.consent) return <label className="check">
    <input type="checkbox" name={k} required={!o} value="Agreed"/>{l}{o?' (optional)':''}
  </label>
  if (t.radio) return <fieldset style={{marginBottom:16}}>
    <legend>{l}{o?' (optional)':''}</legend>
    {t.radio.map((option,i)=><label className="check" key={i}>
      <input type="radio" name={k} value={option} required={!o}/>{option}
    </label>)}
    {o && <label className="check"><input type="radio" name={k} value=""/>No answer</label>}
  </fieldset>
  if (t.multi)
    return (
      <fieldset>
        <legend>{l}{o?' (optional)':' (choose at least one)'}</legend>
        {pairs(t.multi).map(([id, name]) => (
          <label className="check" key={id}>
            <input
              type="checkbox"
              name={k}
              value={id}
              defaultChecked={v.includes(id)}
            />
            {name}
          </label>
        ))}
      </fieldset>
    )
  return (
    <label>
      {l}
      {o ? ' (optional)' : ''}
      {Array.isArray(t) ? (
        <select {...common}>
          <option value="">Select…</option>
          {pairs(t).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      ) : t === 'textarea' ? (
        <textarea {...common} rows="4" />
      ) : k === 'file' ? (
        <input
          name="file"
          type="file"
          required={!o}
          accept={
            t === 'media' || t === 'proof' ? '.pdf,.jpg,.jpeg,.png,.webp' : t === 'image'
              ? '.webp,.png,.jpg,.jpeg'
              : t === 'resource' || t === 'paper'
                ? '.pdf,.docx'
                : '.pdf,.jpg,.jpeg,.png,.webp,.docx'
          }
        />
      ) : (
        <input
          {...common}
          type={t === 'money' ? 'number' : t}
          step={t === 'money' ? '.01' : undefined}
          min={['money', 'number'].includes(t) ? 0 : undefined}
        />
      )}
    </label>
  )
}
async function avatar(f) {
  const img = await createImageBitmap(f),
    canvas = document.createElement('canvas'),
    s = Math.min(img.width, img.height)
  canvas.width = canvas.height = 256
  canvas
    .getContext('2d')
    .drawImage(
      img,
      (img.width - s) / 2,
      (img.height - s) / 2,
      s,
      s,
      0,
      0,
      256,
      256,
    )
  img.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b
          ? resolve(new File([b], 'avatar.webp', { type: b.type }))
          : reject(Error('Cannot convert image')),
      'image/webp',
      0.85,
    ),
  )
}
function Modal({ close, children, profile, required }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog className={profile ? 'account-panel' : undefined} aria-label={profile ? 'Account and roles' : undefined} ref={ref} onCancel={required ? e=>e.preventDefault() : close}>
      {!required && <button className="dismiss" aria-label="Close" onClick={close}>
        <Icon i={9} />
      </button>}
      {children}
    </dialog>
  )
}
function IssuedCode({recipient, code, close}) {
  useEffect(() => {
    const timer = setTimeout(close, 60000)
    return () => clearTimeout(timer)
  }, [])
  return <>
    <h2>First activation</h2>
    <p>Share privately with the verified recipient at <strong>{recipient}</strong> only.</p>
    <p style={{fontSize:30,letterSpacing:'0.12em',fontVariantNumeric:'tabular-nums'}}>{code}</p>
    <p>Ask them to open Activate, select “I have a technician code” and set their own password. Do not request another email code.</p>
    <p>This display closes in 60 seconds. The code can only be used once.</p>
    <button className="primary" onClick={close}>Hide code</button>
  </>
}
function App() {
  const [v, set] = useState(null),
    [page, P] = useState('Overview'),
    [search, Q] = useState(''),
    [limit, L] = useState(30),
    [dark, theme] = useState(false),
    [menu, M] = useState(false),
    [modal, open] = useState(null),
    [error, warn] = useState(''),
    [busy, B] = useState(false),
    [message, msg] = useState(''),
    [refreshing, refresh] = useState(false),
    [login, sign] = useState(false)
  const seq = useRef(0),
    landing = useRef(true)
  const scope = (event = v?.event?.id, role = v?.role) =>
    new URLSearchParams(
      event ? { event, ...(role ? { role } : {}) } : {},
    ).toString()
  function go(p) {
    P(p)
    M(false)
    Q('')
    L(30)
    window.scrollTo(0, 0)
  }
  const loginNotices = useRef(new Map())
  const claiming = useRef(false)
  const readLive = useRef(null)
  const [digest, showDigest] = useState(null)
  const requested=new URLSearchParams(location.search).get('event')
  const initial=requested?scope(requested):''
  async function load(query = scope(), quiet = false) {
    const id = ++seq.current
    if (!quiet) { warn(''); refresh(true) }
    try {
      const state = await api('/api/portal?' + query, undefined, quiet ? v?.viewTag : null)
      if (id !== seq.current || !state) return
      if (
        landing.current &&
        ['Delegate', 'Campus Ambassador', 'Visitor'].includes(state.role)
      )
        go(requested===state.event?.id && state.pages['My registration']?'My registration':'All events')
      if (landing.current) loginNotices.current.clear()
      const context = JSON.stringify([state.id, state.event?.id, state.role])
      if (!loginNotices.current.has(context))
        loginNotices.current.set(context, new Set(state.popups?.map(x => x.id)))
      if (state.onboarding && (landing.current || !quiet)) open(state.onboarding)
      landing.current = false
      set(state)
      sign(false)
      if (!quiet) warn('')
    } catch (e) {
      if (id !== seq.current) return
      if (e.status === 401) {
        set(null)
        sign(true)
        open(null)
      } else if (e.status === 403 && !query) {
        set(null)
        sign(false)
        open(null)
        warn(e.message)
      } else if (e.status === 403 && query) {
        set(null)
        open(null)
        load('')
        go('Overview')
      } else warn(e.message)
    } finally {
      if (id === seq.current) refresh(false)
    }
  }
  useEffect(() => {
    load(initial)
  }, [])
  const context = JSON.stringify([v?.id, v?.event?.id, v?.role])
  const [visible, setVisible] = useState(!document.hidden)
  useEffect(() => {
    const change = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', change)
    return () => document.removeEventListener('visibilitychange', change)
  }, [])
  useEffect(() => {
    if (!v || !visible || modal || busy || refreshing || digest || claiming.current) return
    const batch = v.popups?.filter(x => v.role !== 'Delegate' || loginNotices.current.get(context)?.has(x.id))
    if (!batch?.length) return
    const body = new FormData()
    body.set('key', 'claimPopups')
    body.set('rev', v.revision)
    body.set('values', JSON.stringify({ids: batch.map(x => x.id)}))
    const requestId = seq.current
    claiming.current = true
    api('/api/portal?' + scope(), body).then(() => {
      showDigest({context, batch, day: v.today})
      set(prev => prev === v ? {...v, revision: v.revision + 1, viewTag: null, popups: []} : prev)
    }).catch(error => {
      // Stagger concurrent claims when many members receive the same announcement.
      const delay = error.status === 409 ? 500 + Math.random() * 2000 : 30000
      setTimeout(() => {
        if (seq.current === requestId) readLive.current?.()
      }, delay)
    }).finally(() => { claiming.current = false })
  }, [v, visible, modal, busy, refreshing, digest, context])
  useEffect(() => {
    if (!digest) return
    if (digest.context !== context || digest.day !== v?.today) { showDigest(null); return }
    const expiry = Date.parse(v.today + 'T00:00:00+05:30') + 86400000
    const timer = setTimeout(() => showDigest(null), Math.max(0, expiry - Date.now()))
    return () => clearTimeout(timer)
  }, [digest, context, v?.today])
  const [connected,connection] = useState(false)
  const queued = useRef(false)
  const liveEvent = v?.role && v.role !== 'Visitor' ? v.event?.id : null
  useEffect(() => {
    readLive.current = () => {
      if (!v || modal || busy || refreshing || document.hidden) {
        queued.current = true
        return
      }
      queued.current = false
      load(scope(), true)
    }
    if (queued.current && liveEvent) readLive.current()
  }, [v, modal, busy, refreshing, liveEvent])
  useEffect(() => {
    queued.current = false
    connection(false)
    if (!liveEvent) return
    return watchEvent(liveEvent, () => readLive.current?.(), globalThis.EventSource, connection)
  }, [liveEvent, v?.id, v?.role])
  useEffect(() => {
    if (!v || modal || busy || refreshing) return
    const update = () => {
      if (!document.hidden) load(scope(), true)
    }
    const timer = setInterval(update, 60000)
    const evening = Date.parse(v.today + 'T18:00:00+05:30') - Date.now()
    const boundary = v.staff && evening > 0 ? setTimeout(update, evening + 100) : null
    document.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(timer)
      clearTimeout(boundary)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
    }
  }, [v, modal, busy, refreshing])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => msg(''), 3000)
      return () => clearTimeout(t)
    }
  }, [message])
  async function logout() {
    B(true)
    try { await account({mode:'logout'}); location.reload() }
    catch (e) { B(false); warn(e.message); open(null) }
  }
  if (login)
    return (
      <div className="app access">
        <section>
          <div>
            <img className="seal" src={logo} alt="" />
            <h2>IRIS Summit</h2>
            <p>
              One identity.
              <br />
              Endless opportunities.
            </p>
          </div>
          <Login done={() => { landing.current = true; sign(false); go('Overview'); load(initial) }} />
        </section>
      </div>
    )
  if (!v && !error) return null
  if (!v)
    return (
      <div className="app boot">
        <div className="boot-card">
          <div className="boot-brand"><img className="seal" src={logo} alt="" />IRIS Summit</div>
          <p role="alert">{error}</p>
          <div className="actions">
            <button className="danger" disabled={busy} onClick={logout}>Sign out</button>
            <button className="primary" onClick={() => load('')}>Retry</button>
          </div>
        </div>
      </div>
    )
  const { event, role, pages, priority, metrics, tech, sec } = v,
    current = pages[page],
    overview = !current
  const isPaymentAction = a => ['paymentSetup','pauseUPI','enableUPI','publishRegistration','pauseRegistration'].includes(a.key)
  const fileUrl = (f) => '/api/file?' + scope() + '&key=' + f.key
  function action(spec) {
    warn('')
    open({...spec,revision:v.revision,profiles:spec.directory ? current.rows : undefined})
  }
  const buttons = (list) =>
    list?.map((a, i) => (
      <button
        key={a.key}
        className={a.danger ? 'danger' : i ? 'outline' : 'primary'}
        onClick={() => action(a)}
      >
        {a.title}
      </button>
    ))
  async function save(e) {
    e.preventDefault()
    B(true)
    warn('')
    try {
      const data = new FormData(e.currentTarget),
        values = {},
        body = new FormData()
      const paymentForm=['paymentSetup','campaignQR'].includes(modal.key)
      if(paymentForm && data.has('generateQR')){
        data.set('file',await paymentQR(data.get('upi'),data.get('payee')))
      }
      for (const f of modal.fields) {
        const value = data.get(f.key)
        if (f.key === 'file') {
          if (value?.size) {
            if (value.size > 5242880 && f.type !== 'resource')
              throw Error('Choose a file up to 5 MB.')
            body.set(
              'file',
              modal.key === 'profile' ? await avatar(value) :
                /^(team|ca)(Add|Edit)/.test(modal.key) ? await publicPortrait(value,modal.key.startsWith('ca')||data.get('group')==='ca'?640:1350) : value,
            )
          }
        } else values[f.key] = f.type.multi ? data.getAll(f.key) : value
      }
      if (paymentForm) await checkQR(data.get('file'), values.upi)
      body.set('key', modal.key)
      body.set('values', JSON.stringify(values))
      body.set('rev', modal.builder || modal.directory || /^(teamEdit|caEdit|clearPhoto|toggleProfile):/.test(modal.key) ? modal.revision : v.revision)
      const result = await api('/api/portal?' + scope(), body)
      if (result.activationCode) {
        open({activationCode:result.activationCode, recipient:result.recipient})
        queued.current = true
        return
      }
      open(null)
      msg(result.message || 'Saved')
      await load(v.event ? scope() : '')
    } catch (e) {
      warn(e.message)
      if (e.status === 409) await load(scope(), true)
    } finally {
      B(false)
    }
  }
  const close = () => {
    if (!busy) {
      open(null)
      warn('')
    }
  }
  const choose = (id, r = '') => {
    open(null)
    go('Overview')
    set(null)
    load(scope(id, r))
  }
  const heading = sec
    ? 'Executive overview'
    : tech
      ? 'Infrastructure overview'
      : role === 'Finance'
        ? 'Financial overview'
        : role === 'Campus Ambassador'
          ? 'Your impact matters.'
          : role === 'Delegate'
            ? 'Welcome, ' + v.me + '.'
            : role === 'Visitor'
              ? 'Your IRIS journey.'
              : role
  const primary = pages[tech ? 'System activity' : priority[0]],
    rows =
      current?.rows.filter((r) =>
        [r.title, r.meta, r.status, ...Object.values(r.details)]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase()),
      ) || []
  const nav = (k) => (
    <button
      key={k}
      aria-current={
        (overview ? k === 'Overview' : page === k) ? 'page' : undefined
      }
      onClick={() => go(k)}
    >
      <Icon i={icon(k)} />
      {k}
    </button>
  )
  function record(r, i) {
    const details = Object.entries(r.details).filter(
      ([, val]) => val !== '' && val != null,
    )
    return (
      <article key={i}>
        <div className="record">
          {r.photo && <img src={r.photo} alt="" loading="lazy" />}
          {r.file?.type.startsWith('image/') && (
            <img src={fileUrl(r.file)} alt="" loading="lazy" />
          )}
          <div>
            <b>{r.title}</b>
            <p>{r.meta}</p>
          </div>
          {r.status && <span className="badge">{r.status}</span>}
        </div>
        {r.delivery && <p><b>Invitation email</b> · {r.delivery}</p>}
        {r.progress != null && <progress value={r.progress} max={100} />}
        {r.matrix && (
          <div className="seats">
            {Array.from({ length: r.matrix[1] }, (_, j) => (
              <i key={j} className={j < r.matrix[0] ? 'taken' : ''} />
            ))}
          </div>
        )}
        {details.length > 0 && (
          <details>
            <summary>View details</summary>
            <dl>
              {details.map(([k, val]) => (
                <React.Fragment key={k}>
                  <dt>{k}</dt>
                  <dd>{String(val)}</dd>
                </React.Fragment>
              ))}
            </dl>
          </details>
        )}
        <div className="actions">
          {r.file && (
            <a
              className="outline"
              href={fileUrl(r.file)}
              download={r.file.name}
            >
              Download {r.file.name}
            </a>
          )}
          {r.mediaPath && <>
            <a className="outline" href={r.mediaPath} target="_blank" rel="noopener noreferrer">Open asset</a>
            <button className="primary" onClick={async () => {
              try {
                await navigator.clipboard.writeText(new URL(r.mediaPath, location.origin).href)
                msg('Link copied')
              } catch { warn('Open the asset and copy the address from the browser.') }
            }}>Copy link</button>
          </>}
          {r.url && (
            <a href={r.url} target="_blank" rel="noopener noreferrer">
              Visit partner
            </a>
          )}
          {r.jump && (
            <button className="outline" onClick={() => go(r.jump)}>
              Open
            </button>
          )}
          {r.event && (
            <button
              className="primary"
              onClick={() => {
                choose(r.event)
                if (!v.events.find((x) => x.id === r.event).roles.length)
                  go('My registration')
              }}
            >
              Open event
            </button>
          )}
          {r.print && (
            <button className="outline" onClick={() => open({ doc: r })}>
              View document
            </button>
          )}
          {buttons(r.buttons)}
        </div>
      </article>
    )
  }
  const links = (names) =>
    names.map((k) => (
      <button className="jump" key={k} onClick={() => go(k)}>
        <Icon i={icon(k)} />
        <b>{k}</b>
        <span>{pages[k].rows.length}</span>
      </button>
    ))
  return (
    <div
      className={
        'app ' + (dark || tech ? 'dark ' : '') + (tech ? 'technical' : '')
      }
    >
      <header>
        <button className="burger" aria-label="Menu" onClick={() => M(!menu)}>
          <Icon i={8} />
        </button>
        <button className="brand" onClick={() => go('Overview')}>
          <img className="seal" src={logo} alt="" />
          IRIS Summit
        </button>
        <select
          className="event"
          aria-label="Current event"
          value={event?.id || ''}
          onChange={(e) => choose(e.target.value)}
        >
          {v.events.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <span className="crumb">/　{role}</span>
        <button
          className="bell"
          aria-label="Notifications"
          onClick={() => go('Notifications')}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
          >
            <path d="M4 18h16l-2-3V9a6 6 0 0 0-12 0v6zM10 21h4" />
          </svg>
          {!!v.unread && <i />}
        </button>
        {!tech && (
          <button
            className="theme"
            aria-label="Change theme"
            onClick={() => theme(!dark)}
          >
            {dark ? '☀' : '☾'}
          </button>
        )}
        <button
          className="avatar"
          aria-label="Profile and roles"
          onClick={() => {
            M(false)
            open({ profile: true })
          }}
        >
          {pages['My profile'].rows[0].file ? (
            <img src={fileUrl(pages['My profile'].rows[0].file)} />
          ) : (
            v.me.slice(0, 2).toUpperCase()
          )}
        </button>
      </header>
      {menu && (
        <button
          className="shade"
          aria-label="Close navigation"
          onClick={() => M(false)}
        />
      )}
      <aside className={menu ? 'open' : ''}>
        <small>Workspace</small>
        {nav('Overview')}
        {priority.map(nav)}
        <small>Event & account</small>
        {v.order.filter((k) => !priority.includes(k)).map(nav)}
      </aside>
      <main>
        <div className="heading">
          <div>
            <h1>{current?.title || heading}</h1>
            <p>
              {current?.hint ||
                [event?.name, role, v.idCard].filter(Boolean).join(' / ')}
            </p>
          </div>
          <div className="actions">
            {overview
              ? buttons(
                  sec
                    ? pages['Event settings']?.buttons.slice(1).filter(a=>!isPaymentAction(a))
                    : tech ? pages[role]?.buttons.slice(0,1) : primary?.buttons.slice(0, 1),
                )
              : buttons(current.buttons.filter(a=>!isPaymentAction(a)))}
            <button aria-label="Refresh" title="Refresh" disabled={refreshing} onClick={() => load()}>
              <Icon i={5} />
            </button>
          </div>
        </div>
        {message && (
          <div className="toast" role="status">
            {message}
          </div>
        )}
        {error && !modal && <p role="alert">{error}</p>}
        {refreshing ? (
          <div className="refresh-rows" role="status" aria-label="Refreshing workspace">
            <div /><div /><div />
          </div>
        ) : <>
        {overview && v.idCard && (
          <div className="identity">
            <span>
              {v.me} · {role}
            </span>
            <button onClick={() => open({ profile: true })}>Switch role</button>
          </div>
        )}
        {v.alerts.slice(0, 3).map(([k, s], i) => (
          <button className="notice" key={i} onClick={() => go(k)}>
            {s}
          </button>
        ))}
        {(overview || page === 'All events') && ['Visitor', 'Delegate'].includes(role) &&
          pages.Partners?.rows.length > 0 && (
          <section className="partner-banners" aria-label="Official partners">
            <h2>Our official partners</h2>
            {pages.Partners.rows.map(r => (
              <article key={r.file.key}>
                <img src={fileUrl(r.file)} alt={r.title + ' · ' + r.meta} loading="lazy" />
                <h3>{r.title} · {r.meta}</h3>
                <p>{r.details.Offer}</p>
                {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer">Visit partner ↗</a>}
              </article>
            ))}
          </section>
        )}
        {overview ? (
          <>
            <div className="stats">
              {metrics.map((m) => (
                <section key={m.t}>
                  <small>{m.t}</small>
                  <h2>{m.v}</h2>
                  <p>{m.h}</p>
                </section>
              ))}
            </div>
            {tech && <Capacity key={scope()} query={scope()} connected={connected} />}
            <div className="split">
              <div>
                {sec ? (
                  <section>
                    <h2>Department progress</h2>
                    <p>Completed tasks by assignee</p>
                    {v.progress?.length ? (
                      v.progress.map((d) => (
                        <article key={d.title}>
                          <b>
                            {d.title} · {d.done}/{d.total}
                          </b>
                          <progress value={d.done} max={d.total} />
                        </article>
                      ))
                    ) : (
                      <div className="empty">
                        <img className="seal" src={logo} alt="" />
                        <h3>Organise your team</h3>
                        <p>Assign members and tasks to track progress.</p>
                        <button
                          className="primary"
                          onClick={() => go('Members')}
                        >
                          Manage members
                        </button>
                      </div>
                    )}
                  </section>
                ) : (
                  <section>
                    <h2>{primary.title}</h2>
                    <p>{primary.hint}</p>
                    {primary.rows.slice(0, 4).map(record)}
                    {!primary.rows.length && (
                      <p className="empty">No records yet.</p>
                    )}
                    <button
                      className="outline"
                      onClick={() => go(primary.title)}
                    >
                      Open {primary.title}
                    </button>
                  </section>
                )}
                {role === 'Finance' && (
                  <section>
                    <h2>Income breakdown</h2>
                    {pages['Income breakdown'].rows.map(record)}
                  </section>
                )}
                {role === 'Delegate' && (
                  <section>
                    <h2>Academic resources</h2>
                    {pages['Academic resources']?.rows.length ? (
                      pages['Academic resources'].rows.map(record)
                    ) : (
                      <p>
                        Resources will appear when your committee releases them.
                      </p>
                    )}
                  </section>
                )}
                {role === 'Campus Ambassador' && (
                  <section>
                    <h2>Referral milestones</h2>
                    {[
                      'Discount on registration',
                      'Free registration and merchandise',
                      'Recommendation and cash or voucher',
                    ].map((title, i) => (
                      <article key={title}>
                        <b>
                          {[10, 15, 20][i]}+ · {title}
                        </b>
                        <progress max={[10, 15, 20][i]} value={metrics[0].v} />
                      </article>
                    ))}
                    <p>* Perks are subject to change and approval.</p>
                  </section>
                )}
              </div>
              <div>
                <section>
                  <h2>{sec ? 'Quick management' : 'Workspace'}</h2>
                  {links(priority)}
                </section>
                <section>
                  <h2>Notifications</h2>
                  {pages.Notifications.rows.slice(0, 3).map(record)}
                  {!pages.Notifications.rows.length && (
                    <p>You’re up to date.</p>
                  )}
                </section>
              </div>
            </div>
          </>
        ) : (
          <>
            {current.payment && <PaymentPanel key={scope()+page+(current.payment.key||'')} info={current.payment} fileUrl={fileUrl} controls={buttons(current.buttons.filter(isPaymentAction))}/>}
            {tech && page === 'Infrastructure' && <Capacity key={scope()} query={scope()} connected={connected} />}
            {page === 'My profile' && (
              <section>
                <button
                  className="outline"
                  onClick={() => open({ profile: true })}
                >
                  Roles and account
                </button>
              </section>
            )}
            {(!current.payment || current.rows.length>0 || current.payment.admin) && <section>
              {page === 'Infrastructure' && <h2>Manual allowances</h2>}
              <div className="tools">
                <input
                  type="search"
                  placeholder={'Search ' + page.toLowerCase()}
                  aria-label="Search"
                  value={search}
                  onChange={(e) => {
                    Q(e.target.value)
                    L(30)
                  }}
                />
                <span>{rows.length} records</span>
              </div>
              {rows.slice(0, limit).map(record)}
              {!rows.length && (
                <div className="empty">
                  <Icon i={icon(page)} />
                  <h3>{search ? 'No matches' : page === 'Infrastructure' ? 'No manual allowances' : 'No records yet'}</h3>
                  <p>{search ? 'Try a different search.' : page === 'Infrastructure' ? 'Use Record allowance for billing limits you track yourself.' : current.hint}</p>
                </div>
              )}
              {rows.length > limit && (
                <button className="outline" onClick={() => L(limit + 30)}>
                  Show more
                </button>
              )}
            </section>}
          </>
        )}
        </>}
        <footer>
          <div className="brand">
            <img className="seal" src={logo} alt="" />
            IRIS Summit
          </div>
          <p>{v.today} · IST</p>
        </footer>
      </main>
      {digest?.context === context && !modal && visible && (
        <Modal close={() => showDigest(null)}>
          <h2>{role === 'Delegate' ? 'New notifications' : 'Reminders'}</h2>
          <p>{event?.name}</p>
          {digest.batch.map(item => (
            <article className="reminder-item" key={item.id}>
              <strong>{item.title}</strong>
              <p>{item.meta}</p>
              <button className="outline" onClick={() => {
                showDigest(null)
                go(item.page)
                if (item.page === 'Daily reports') {
                  const report = pages[item.page]?.buttons.find(x => x.key === 'report')
                  if (report) action(report)
                }
              }}>{item.page === 'Daily reports' ? 'Fill report' : 'Open ' + item.page}</button>
            </article>
          ))}
          <button className="primary" onClick={() => showDigest(null)}>Dismiss</button>
        </Modal>
      )}
      {modal && (
        <Modal close={close} profile={modal.profile} required={modal.key==='confirmProfile'}>
          {modal.activationCode ? (
            <IssuedCode recipient={modal.recipient} code={modal.activationCode} close={() => open(null)} />
          ) : modal.profile ? (
            <>
              <h2>{v.me}</h2>
              <p>{event?.name}</p>
              {!!event?.roles.length && (
                <label className="role-field">
                  Switch role
                  <select value={role} disabled={busy} onChange={e => choose(event.id, e.target.value)}>
                    {event.roles.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                </label>
              )}
              {['All events', 'My profile', 'Support'].map(k => (
                <button className="account-link" key={k} onClick={() => { close(); go(k) }}>
                  {k}<span aria-hidden="true">›</span>
                </button>
              ))}
              <button className="account-link" onClick={() => open({ change: true })}>
                Reset password<span aria-hidden="true">›</span>
              </button>
              <button className="danger sign-out" disabled={busy} onClick={logout}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5" />
                </svg>
                {busy ? 'Signing out…' : 'Sign out'}
              </button>
            </>
          ) : modal.change ? (
            <Login change={pages["My profile"].rows[0].meta} done={() => location.reload()} />
          ) : modal.doc?.design ? (
            <DocumentView record={modal.doc} fileUrl={fileUrl}/>
          ) : modal.doc ? (
            <div className="letter">
              <img className="seal" src={logo} alt="" />
              <h2>IRIS Summit · {event.name}</h2>
              <h1>{modal.doc.title}</h1>
              <h3>{modal.doc.meta}</h3>
              <p>{modal.doc.details.Text}</p>
              <b>{modal.doc.details.Signatory}</b>
              <p>
                {modal.doc.details.Office} · {modal.doc.details.Issued}
              </p>
              <small>{modal.doc.status}</small>
              <img alt="Scan to verify" style={{width:"24mm",height:"24mm",display:"block"}} src={verificationQR(modal.doc.status).toDataURL()}/>
              <button className="primary" onClick={() => window.print()}>
                Print / Save PDF
              </button>
            </div>
          ) : (
            <form onSubmit={save}>
              <h2>{modal.title}</h2>
              <p>
                {event?.name} · {role}
              </p>
              {modal.key.startsWith('activation:') && <p>For {modal.recipient} only. This replaces their previous invitation code. Verify their identity before sharing it privately by phone or message.</p>}
              {modal.key==='confirmProfile' && <>
                <p>Use your full name for your IRIS profile and documents. Your event Secretariat can use this mobile number for event updates.</p>
                <button type="button" className="outline" disabled={busy} onClick={logout}>Sign out</button>
              </>}
              {!modal.fields.length && (
                <p>Confirm this action for the selected record?</p>
              )}
              { /^ca(Add|Edit)/.test(modal.key) && <p>Only the approved public portrait, name and Campus Ambassador title appear on the website.</p>}
              {/^team(Add|Edit)/.test(modal.key) && <p>Only use portraits and links approved for public sharing. Uploaded photos are accessible by link even for hidden profiles. Leave both photo fields blank to keep the current portrait.</p>}
              {modal.key === 'event' && <p>Changing the stage, fee or registration window closes registration until the Founder publishes it again.</p>}
              {modal.key === 'paymentSetup' && <p>Generate a QR from the UPI ID or upload a matching static QR. Saving pauses payments and closes paid registration until you approve and publish again.</p>}
              {modal.key === 'enableUPI' && <p>Verify the payee in your UPI app first. Approval allows payments when paid registration is open.</p>}
              {modal.key === 'publishAsset' && <p>Use approved public material only. Never upload receipts, position papers or personal documents here.</p>}
              {modal.key === 'invite' && <p>New invitees will receive their assigned positions and a link to the portal by email.</p>}
              {['paymentSetup','campaignQR'].includes(modal.key) ? <UpiFields key={modal.key} fields={modal.fields} clear={warn}/> : modal.directory ? <TeamOrder directory={modal.directory} profiles={modal.profiles}/> : modal.builder ? <RegistrationBuilder builder={modal.builder} Field={Field}/> : modal.key === 'design' ? (
                <Designer designs={pages.Documents.designs} edition={event.name} fileUrl={fileUrl}/>
              ) : modal.fields.map((f) => (
                f.key==='file' && /^(team|ca)(Add|Edit)/.test(modal.key)
                  ? <PortraitField key={f.key} f={f} original={modal.original}/>
                  : <Field f={f} key={f.key} />
              ))}
              {error && <p role="alert">{error}</p>}
              {!modal.builder?.locked && <button className={modal.danger ? 'primary danger' : 'primary'} disabled={busy}>
                {busy ? 'Saving…' : modal.directory ? 'Save order' : modal.builder ? 'Save form' : modal.key === 'paymentSetup' ? 'Save payment draft' : modal.key === 'design' ? 'Save template' : modal.title}
              </button>}
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
