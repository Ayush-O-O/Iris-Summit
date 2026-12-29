import {publicMatrix} from './lib/matrix.ts'
import {committees} from './frontend/src/committees.ts'
import {documentResponse, docs} from './lib/document.ts'
import {publicWindow} from './portal/api/window.mjs'
import {statSync} from 'node:fs'
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import {
  readFileSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from 'node:fs'
import {
  scrypt,
  randomBytes,
  timingSafeEqual,
  createHash,
  randomUUID,
} from 'node:crypto'
import { promisify } from 'node:util'
import { handle, json, failure } from './portal/api/service.mjs'
import { check, need } from './portal/api/roles.mjs'
import { capacityHandler } from './frontend/secretariat/capacity.server.mjs'
const root = process.env.IRIS_DATA || '.local',
  port = Number(process.env.PORT || 4174),
  base = 'http://127.0.0.1:' + port
mkdirSync(root + '/objects', { recursive: true, mode: 0o700 })
const db = new DatabaseSync(root + '/iris.sqlite')
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='records'").get())
  db.exec(
    readFileSync('drizzle/0000_portal.sql', 'utf8').replaceAll(
      '--> statement-breakpoint',
      '',
    ),
  )
db.exec(
  'CREATE TABLE IF NOT EXISTS accounts(email TEXT PRIMARY KEY,subject TEXT UNIQUE,hash TEXT,code TEXT,until INTEGER)',
)
const q = (s) => db.prepare(s)
const store = {
  load() {
    return {
      rev: q('SELECT COALESCE(MAX(revision),0) n FROM commits').get().n,
      rows: q('SELECT body FROM records ORDER BY rowid')
        .all()
        .map((r) => JSON.parse(r.body)),
    }
  },
  save(rev, items) {
    db.exec('BEGIN IMMEDIATE')
    try {
      q('INSERT INTO commits VALUES (?)').run(rev + 1)
      for (const x of items)
        q(
          'INSERT INTO records VALUES (?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',
        ).run(x.id, JSON.stringify(x))
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  },
  put: async (k, f) =>
    writeFileSync(
      root + '/objects/' + k,
      new Uint8Array(await f.arrayBuffer()),
      { mode: 0o600 },
    ),
  get: (k) => readFileSync(root + '/objects/' + k),
  remove: (k) => rmSync(root + '/objects/' + k),
}
const secret = () => randomBytes(24).toString('hex'),
  digest = (x) => createHash('sha256').update(x).digest('hex')
async function derive(p, s = secret()) {
  return (
    s +
    ':' +
    (
      await promisify(scrypt)(p, s, 64, { N: 32768, maxmem: 67108864 })
    ).toString('hex')
  )
}
const cookie = (t) =>
  'iris=' +
  t +
  '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
  (t ? 604800 : 0)
async function auth(req, account, token) {
  need(
    req.method === 'POST' &&
      req.headers.get('origin') === base &&
      req.headers.get('x-iris') === 'portal',
  )
  const { mode, login, password, code, current } = await req.json()
  if (mode === 'logout') {
    q('DELETE FROM sessions WHERE token=?').run(token)
    return Response.json({}, { headers: { 'Set-Cookie': cookie('') } })
  }
  let email = String(login || '')
    .trim()
    .toLowerCase()
  if (mode === 'change') {
    need(account)
    email = account.email
  }
  if (!email.includes('@'))
    email =
      store
        .load()
        .rows.find((r) => r.kind === 'User' && r.login?.toLowerCase() === email)
        ?.email || ''
  check(
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && email.length <= 240,
    'Enter a valid email or login ID.',
  )
  const key = digest(email + '|' + Math.floor(Date.now() / 600000))
  need(
    q(
      'INSERT INTO throttle VALUES (?,1) ON CONFLICT(id) DO UPDATE SET hits=hits+1 RETURNING hits',
    ).get(key).hits <= 15,
    'Try again in ten minutes.',
    429,
  )
  let a = q('SELECT * FROM accounts WHERE email=?').get(email)
  if (mode === 'send') {
    if (!a)
      q('INSERT INTO accounts(email,subject) VALUES (?,?)').run(
        email,
        randomUUID(),
      )
    const otp = secret().slice(0, 12)
    q('UPDATE accounts SET code=?,until=? WHERE email=?').run(
      digest(otp),
      Date.now() + 900000,
      email,
    )
    if (process.env.BREVO_KEY && process.env.IRIS_SENDER) {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sender: { email: process.env.IRIS_SENDER },
          to: [{ email }],
          subject: 'IRIS Summit account verification',
          textContent:
            'Your one-time code is ' + otp + '. It expires in 15 minutes.',
        }),
      })
      need(res.ok, 'Email service unavailable', 503)
    } else {
      writeFileSync(
        root + '/activation-' + digest(email).slice(0, 12) + '.txt',
        otp,
        { mode: 0o600 },
      )
      return json({
        message:
          'Open ' + root + '/activation-' + digest(email).slice(0, 12) +
          '.txt and copy the 12 characters inside. Reopen the file after each resend. Only the latest code works for 15 minutes.',
      })
    }
    return json({ message: 'Check your inbox. Codes expire after 15 minutes.' })
  }
  check(
    typeof password === 'string' &&
      password.length >= 8 &&
      password.length <= 128,
    'Use 8–128 characters.',
  )
  if (mode === 'activate') {
    const entered = String(code ?? '').trim().toLowerCase()
    check(/^[a-f0-9]{12}$/.test(entered), 'Paste the 12 characters inside the activation file, not the filename.')
    const hash = await derive(password)
    need(
      a &&
        q(
          'UPDATE accounts SET hash=?,code=NULL,until=NULL WHERE email=? AND code=? AND until>?',
        ).run(hash, email, digest(entered), Date.now()).changes,
      'Code invalid, expired or already used. Check the email and reopen the latest file. If you already activated, use Sign in.',
    )
    q('DELETE FROM sessions WHERE account=?').run(a.subject)
    rmSync(root + '/activation-' + digest(email).slice(0, 12) + '.txt', {
      force: true,
    })
  } else {
    need(['login', 'change'].includes(mode) && a?.hash, 'Invalid credentials.')
    const candidate = await derive(
      mode === 'change' ? String(current) : password,
      a.hash.split(':')[0],
    )
    need(
      timingSafeEqual(Buffer.from(candidate), Buffer.from(a.hash)),
      'Invalid credentials.',
    )
    if (mode === 'change') {
      const hash = await derive(password)
      need(
        q('UPDATE accounts SET hash=?,code=NULL WHERE email=? AND hash=?').run(
          hash,
          email,
          a.hash,
        ).changes,
      )
      q('DELETE FROM sessions WHERE account=?').run(a.subject)
    } else
      need(
        q('SELECT 1 FROM accounts WHERE email=? AND hash=?').get(email, a.hash),
      )
  }
  const t = secret()
  q('INSERT INTO sessions VALUES(?,?,?)').run(
    digest(t),
    a.subject,
    Date.now() + 604800000,
  )
  return Response.json({}, { headers: { 'Set-Cookie': cookie(t) } })
}
const founder = process.env.IRIS_OWNER?.trim().toLowerCase()
if (!founder && !store.load().rows.length)
  throw Error('Set IRIS_OWNER to the founder email before first launch.')
async function serve(req) {
  const path = new URL(req.url).pathname
  if (req.method === 'GET' || req.method === 'HEAD') {
    const page = path.slice(1)
    const aliases = {'':'index',prism:'event-01','iris-prism':'event-01',summit:'event-01','event-02':'events'}
    const file = Object.hasOwn(aliases,page) ? aliases[page]+'.html' : page.endsWith('.html') ? page : page+'.html'
    if (docs.includes(file)) return documentResponse(file)
    if (['/portal','/portal/','/staff'].includes(path)) return Response.redirect(base+'/portal/index.html')
    if (path === '/api/events') {
      const event = q("SELECT body FROM records WHERE id='prism'").get()
      return json(publicWindow(event && JSON.parse(event.body)))
    }
    if (path === '/api/seat-counts') {
      const {rows}=store.load()
      if(!rows.some(r=>r.id==='prism' && !['Draft','Archived'].includes(r.status))) return json([])
      const records=rows.filter(r=>r.e==='prism')
      return json(publicMatrix(committees, records.filter(c=>c.kind==='Committee' && c.seats===30)
        .map(c=>({committee:c.name,filled:records.filter(r=>r.kind==='Registration' && r.status==='Approved' && r.committee===c.id).length}))))
    }
    const mime = {js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',ico:'image/x-icon',woff2:'font/woff2',pdf:'application/pdf',txt:'text/plain'}
    const ext = path.split('.').pop()
    if (/^[/][a-zA-Z0-9_-][a-zA-Z0-9_./-]*$/.test(path) && !path.includes('..') && Object.hasOwn(mime,ext) && statSync('public'+path,{throwIfNoEntry:false})?.isFile())
      return new Response(readFileSync('public'+path),{headers:{'Content-Type':mime[ext],'Cache-Control':'no-cache'}})
    if (!path.startsWith('/api/')) return new Response(null,{status:404})
  }
  if (path === '/api/waitlist' && req.method === 'POST') {
    need(req.headers.get('origin')===base)
    const {name,email,phone} = await req.json()
    check(typeof name==='string' && name.trim() && name.length<=90 && typeof email==='string' && email.length<=254 && /^[^@\s]+@[^@\s]+[.][^@\s]+$/.test(email) && /^[6-9]\d{9}$/.test(phone),'Check the supplied fields.')
    db.exec('CREATE TABLE IF NOT EXISTS interest(email TEXT PRIMARY KEY, name TEXT, phone TEXT)')
    q('INSERT OR IGNORE INTO interest VALUES (?,?,?)').run(email.toLowerCase(),name.trim(),phone)
    return json({ok:true})
  }
  const token = digest(
    req.headers.get('cookie')?.match(/(?:^|; )iris=([a-f0-9]+)/)?.[1] || '',
  )
  const a = q(
    'SELECT subject,email FROM sessions JOIN accounts ON account=subject WHERE token=? AND expiry>?',
  ).get(token, Date.now())
  if (path === '/api/account') return auth(req, a, token)
  if (!a) return json({ local: true, error: 'Please sign in.' }, 401)
  if (!q("SELECT 1 FROM records WHERE id='prism'").get() && a.email !== founder) return json({error:'Sign in with the founder email configured in IRIS_OWNER first. Other accounts can sign in after setup.'},403)
  if (path === '/api/capacity')
    return capacityHandler(() => {
      const rows = store.load().rows,
        u = rows.find((r) => r.identity === a.subject && r.status === 'Active')
      return (
        !!u &&
        rows.some(
          (m) =>
            m.kind === 'Member' &&
            m.user === u.id &&
            m.status === 'Active' &&
            m.roles.some((r) =>
              ['Founder', 'Technical & Digital Operations'].includes(r),
            ),
        )
      )
    })(req)
  return handle(req, store, a, a.email === founder, true)
}
createServer(async (req, res) => {
  let response
  try {
    need('http://' + req.headers.host === base)
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      check(size <= 16777216, 'Request too large')
      chunks.push(chunk)
    }
    response = await serve(
      new Request(base + req.url, {
        method: req.method,
        headers: req.headers,
        body: size ? Buffer.concat(chunks) : undefined,
      }),
    )
  } catch (err) {
    response = failure(err)
  }
  res.setHeader('X-Robots-Tag', 'noindex')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'",
  )
  res.writeHead(response.status, Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
}).listen(port, '127.0.0.1', () => console.log(base))
