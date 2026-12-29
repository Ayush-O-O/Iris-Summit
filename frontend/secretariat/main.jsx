import Capacity from './Capacity.jsx'
import React, { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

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
const logo = '/assets/logo.webp'
import { useEffect, useRef } from 'react'
const aws = import.meta.env.VITE_IRIS_URL ? import('./aws.js') : null
const params = new URLSearchParams(location.search)
const entry = params.get('entry') || sessionStorage.getItem('irisReturn')
sessionStorage.removeItem('irisReturn')
const delegateEntry = ['delegate','prism'].includes(entry)
if (delegateEntry) document.title = 'IRIS Summit · Delegate Portal'
const headers = { 'X-Iris': 'portal' }
async function api(url, body) {
  const res = await fetch(
    url,
    body ? { method: 'POST', headers, body } : { cache: 'no-store' },
  )
  const data = await res.json()
  if (!res.ok)
    throw Object.assign(Error(data.error || 'Request failed'), {
      status: res.status,
      local: data.local,
    })
  return data
}
const account = (v) => api('/api/account', JSON.stringify(v))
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
  const [mode, set] = useState(change ? 'change' : params.has('activate') ? 'activate' : 'login'),
    [message, msg] = useState(''),
    [visible, show] = useState(false),
    [busy, wait] = useState(false)
  async function sendCode(e) {
    const form = e.currentTarget.form
    if (!form.elements.login.reportValidity()) return
    wait(true)
    msg('')
    try {
      const data = await account({mode: 'send', login: form.elements.login.value})
      form.elements.code.value = ''
      form.elements.code.focus()
      msg(data.message)
    } catch (err) {
      msg(err.message)
    } finally {
      wait(false)
    }
  }
  async function submit(e) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    wait(true)
    msg('')
    try {
      const data = await account({ ...Object.fromEntries(f), mode })
      if (data.message) msg(data.message)
      else done()
    } catch (e) {
      msg(e.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form onSubmit={submit}>
      <h1>
        {change
          ? 'Change password'
          : mode === 'login'
            ? delegateEntry ? 'Delegate sign in' : 'Welcome back.'
            : 'Activate or reset'}
      </h1>
      {!change && (
        <div className="tabs">
          {['login', 'activate'].map((m) => (
            <button
              key={m}
              type="button"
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
      {change ? (
        <label>
          Current password
          <input type="password" name="current" required />
        </label>
      ) : (
        <label>
          Login ID or email
          <input name="login" required />
        </label>
      )}
      {mode === 'activate' && (
        <>
          <button
            className="request"
            type="button" onClick={sendCode}
            disabled={busy}

          >
            Send or resend code
          </button>
          <label>
            Verification code
            <input required name="code" autoComplete="one-time-code" spellCheck={false} />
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
      <button className="primary" disabled={busy}>
        {change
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
        <a href="mailto:iris.summit.27@gmail.com">Contact IRIS support</a>
      )}
    </form>
  )
}
const pairs = (a) => a.map((o) => (Array.isArray(o) ? o : [o, o]))
function Field({ f }) {
  const { type: t, key: k, label: l, value: v, optional: o } = f,
    common = { required: !o, name: k, defaultValue: v }
  if (t.multi)
    return (
      <fieldset>
        <legend>{l}</legend>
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
            t === 'image'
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
function Modal({ close, children }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} onCancel={close}>
      <button className="dismiss" aria-label="Close" onClick={close}>
        <Icon i={9} />
      </button>
      {children}
    </dialog>
  )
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
  async function load(query = scope(), quiet = false) {
    const id = ++seq.current
    try {
      if (aws) await (await aws).ready()
      const state = await api('/api/portal?' + query)
      if (id !== seq.current) return
      if (landing.current && delegateEntry && !query) {
        const target = entry === 'prism' ? state.events.find(x => x.id === 'prism') :
          state.events.length === 1 ? state.events[0] : null
        if (target) {
          const role = target.roles.includes('Delegate') ? 'Delegate' : 'Visitor'
          if (state.event?.id !== target.id || state.role !== role)
            return load(scope(target.id, role))
        } else go('All events')
      }
      if (landing.current) {
        if (delegateEntry && state.event && (query || state.events.length === 1) &&
            (entry !== 'prism' || state.event.id === 'prism'))
          go(state.role === 'Delegate' ? 'Overview' : 'My registration')
        else if (delegateEntry || ['Delegate','Campus Ambassador','Visitor'].includes(state.role))
          go('All events')
      }
      landing.current = false
      set(state)
      sign(false)
      if (!quiet) warn('')
    } catch (e) {
      if (id !== seq.current) return
      if (e.aws || (e.status === 401 && aws)) {
        set(null)
        sign('aws')
        open(null)
      } else if (e.status === 401 && e.local) {
        set(null)
        landing.current = true
        sign(true)
        open(null)
      } else if (e.status === 403 && query) {
        set(null)
        open(null)
        load('')
        go('Overview')
      } else {
        if (!v) sign(false)
        warn(e.message)
      }
    }
  }
  useEffect(() => {
    load('')
  }, [])
  useEffect(() => {
    if (!v || modal || busy) return
    const update = () => {
      if (!document.hidden) load(scope(), true)
    }
    const timer = aws ? null : setInterval(update, 60000)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', update)
    }
  }, [v, modal, busy])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => msg(''), 3000)
      return () => clearTimeout(t)
    }
  }, [message])
  if (login)
    return (
      <div className="app access">
        <section>
          <div>
            <img src={logo} />
            <h2>IRIS Summit</h2>
            <p>
              One identity.
              <br />
              Endless opportunities.
            </p>
          </div>
          {login === 'aws' ? (
            <div className="authAWS">
              <h1>{delegateEntry ? 'Delegate sign in' : 'Welcome back.'}</h1>
              <p>One account for every IRIS event.</p>
              <button
                className="primary"
                onClick={async () => {
                  if (delegateEntry) sessionStorage.setItem('irisReturn', entry)
                  ;(await aws).signin()
                }}
              >
                Sign in
              </button>
              <button
                className="outline"
                onClick={async () => {
                  if (delegateEntry) sessionStorage.setItem('irisReturn', entry)
                  ;(await aws).signin(true)
                }}
              >
                Activate an account
              </button>
              <a href="mailto:iris.summit.27@gmail.com">Contact support</a>
            </div>
          ) : (
            <Login
              done={() => {
                sign(false)
                warn('')
                go('Overview')
                load('')
              }}
            />
          )}
        </section>
      </div>
    )
  if (!v)
    return (
      <div className="app skeleton" role="status">
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={() => load('')}>Retry</button>
            <button onClick={async () => {
              if (aws) return (await aws).logout()
              await account({mode:'logout'})
              location.reload()
            }}>Sign out and switch account</button>
          </>
        ) : (
          <>
            <img src={logo} width="60" />
            <h2>IRIS Summit</h2>
            <progress />
          </>
        )}
      </div>
    )
  const { event, role, pages, priority, metrics, tech, sec } = v,
    current = pages[page],
    overview = !current
  const fileUrl = (f) => '/api/file?' + scope() + '&key=' + f.key
  function action(spec) {
    warn('')
    open(spec)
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
      for (const f of modal.fields) {
        const value = data.get(f.key)
        if (f.key === 'file') {
          if (value?.size) {
            if (value.size > 5242880 && f.type !== 'resource')
              throw Error('Choose a file up to 5 MB.')
            body.set(
              'file',
              modal.key === 'profile' ? await avatar(value) : value,
            )
          }
        } else values[f.key] = f.type.multi ? data.getAll(f.key) : value
      }
      body.set('key', modal.key)
      body.set('values', JSON.stringify(values))
      body.set('rev', v.revision)
      await api('/api/portal?' + scope(), body)
      open(null)
      msg('Saved')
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
            ? 'Delegate dashboard'
            : role === 'Visitor'
              ? 'Your IRIS journey.'
              : role
  const primary = pages[priority[0]],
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
          {r.file?.type.startsWith('image/') && (
            <img src={fileUrl(r.file)} alt="" loading="lazy" />
          )}
          <div>
            <b>{r.title}</b>
            <p>{r.meta}</p>
          </div>
          {r.status && <span className="badge">{r.status}</span>}
        </div>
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
                const roles = v.events.find(x=>x.id===r.event).roles
                choose(r.event, delegateEntry ? roles.includes('Delegate') ? 'Delegate' : 'Visitor' : '')
                if (!roles.length || (delegateEntry && !roles.includes('Delegate')))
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
          <img src={logo} alt="IRIS" />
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
                    ? pages['Event settings']?.buttons.slice(1)
                    : primary?.buttons.slice(0, 1),
                )
              : buttons(current.buttons)}
            <button aria-label="Refresh" title="Refresh" onClick={() => load()}>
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
            {(tech || role === 'Founder') && <Capacity local={v.local} />}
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
                        <img src={logo} />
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
                {pages.Partners?.rows.length > 0 && role === 'Delegate' && (
                  <section>
                    <h2>Our official partners</h2>
                    {pages.Partners.rows.map(record)}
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
            <section>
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
                  <h3>{search ? 'No matches' : 'No records yet'}</h3>
                  <p>{search ? 'Try a different search.' : current.hint}</p>
                </div>
              )}
              {rows.length > limit && (
                <button className="outline" onClick={() => L(limit + 30)}>
                  Show more
                </button>
              )}
            </section>
          </>
        )}
        <footer>
          <div className="brand">
            <img src={logo} />
            IRIS Summit
          </div>
          <p>{v.today} · IST</p>
        </footer>
      </main>
      {modal && (
        <Modal close={close}>
          {modal.profile ? (
            <>
              <h2>{v.me}</h2>
              <p>{event?.name}</p>
              <h3>Switch role</h3>
              {event?.roles.map((r) => (
                <button
                  key={r}
                  className="jump"
                  aria-pressed={role === r}
                  onClick={() => choose(event.id, r)}
                >
                  {r}
                </button>
              ))}
              {['All events', 'My profile', 'Support'].map((k) => (
                <button
                  className="jump"
                  key={k}
                  onClick={() => {
                    close()
                    go(k)
                  }}
                >
                  {k}
                </button>
              ))}
              {aws ? (
                <button
                  className="jump"
                  onClick={async () => {
                    await (await aws).logout()
                  }}
                >
                  Sign out
                </button>
              ) : v.local ? (
                <>
                  <button
                    className="jump"
                    onClick={() => open({ change: true })}
                  >
                    Change password
                  </button>
                  <button
                    className="jump"
                    onClick={async () => {
                      await account({ mode: 'logout' })
                      location.reload()
                    }}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <a className="jump" target="_top" href="/signout-with-chatgpt">
                  Sign out
                </a>
              )}
            </>
          ) : modal.change ? (
            <Login change done={close} />
          ) : modal.doc ? (
            <div className="letter">
              <img src={logo} />
              <h2>IRIS Summit · {event.name}</h2>
              <h1>{modal.doc.title}</h1>
              <h3>{modal.doc.meta}</h3>
              <p>{modal.doc.details.Text}</p>
              <b>{modal.doc.details.Signatory}</b>
              <p>
                {modal.doc.details.Office} · {modal.doc.details.Issued}
              </p>
              <small>{modal.doc.status}</small>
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
              {!modal.fields.length && (
                <p>Confirm this action for the selected record?</p>
              )}
              {modal.fields.map((f) => (
                <Field f={f} key={f.key} />
              ))}
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={busy}>
                {busy ? 'Saving…' : modal.title}
              </button>
            </form>
          )}
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
