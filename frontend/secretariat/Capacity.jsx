import React, { useState, useEffect } from 'react'
import { valid, status } from './capacity.mjs'
const key = 'iris.amplify.basic'
const fmt = (n) => Number(n.toFixed(3)).toLocaleString()
function saved() {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
export default function Capacity({ local }) {
  const [now, tick] = useState(Date.now),
    [reading, set] = useState(saved),
    [open, show] = useState(false),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const url =
    import.meta.env.VITE_CAPACITY_ENDPOINT || (local ? '/api/capacity' : '')
  const current = valid(reading, now),
    h = current ? reading.hours : null
  const date = new Date(now),
    reset = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1))
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  function update(r, source) {
    const time = Date.now()
    if (!valid(r, time)) throw Error()
    const entry = { hours: r.hours, at: r.at, source }
    set(entry)
    tick(time)
    warn('')
    show(false)
    try {
      localStorage.setItem(key, JSON.stringify(entry))
    } catch {
      warn('This reading could not be saved on this device.')
    }
  }
  async function refresh() {
    wait(true)
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: AbortSignal.timeout(12000),
      })
      if (!res.ok) throw Error()
      update(await res.json(), 'AWS')
    } catch {
      warn('AWS refresh failed. Any saved reading is unchanged.')
    } finally {
      wait(false)
    }
  }
  return (
    <section className="capacity">
      <div className="capRow">
        <h2>Amplify · BCU monitor</h2>
        <strong
          aria-live="polite"
          data-level={h >= 80 ? 'high' : h >= 50 ? 'warn' : ''}
        >
          {current ? status(h) : 'Unavailable'}
        </strong>
      </div>
      <p>
        Basic plan · All backend branches · Resets{' '}
        {reset.toLocaleDateString('en-GB', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        })}{' '}
        UTC
      </p>
      <div className="capRow">
        <b>{current ? fmt(h) : '—'} / 100 BCU-hours</b>
        <span>
          {current
            ? fmt(Math.max(0, 100 - h)) + ' remaining'
            : 'No reading this month'}
        </span>
      </div>
      {current && (
        <progress
          aria-label="Monthly BCU-hours used"
          max="100"
          value={Math.min(h, 100)}
        />
      )}
      <p>Target 50 BCU-hours · Critical at 80</p>
      <div className="capRow">
        <span>
          {current
            ? reading.source +
              ' · ' +
              new Date(reading.at).toLocaleString() +
              (now - reading.at >= 86400000 ? ' · Stale' : '')
            : url
              ? 'Refresh to check AWS'
              : 'AWS connection pending'}
        </span>
        {url && (
          <button disabled={busy} onClick={refresh}>
            {busy ? 'Checking…' : 'Refresh AWS'}
          </button>
        )}
        <button
          disabled={busy}
          aria-expanded={open}
          onClick={() => show(!open)}
        >
          {open ? 'Cancel' : 'Enter reading'}
        </button>
      </div>
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            update(
              {
                hours: e.currentTarget.elements.hours.valueAsNumber,
                at: Date.now(),
              },
              'Manual entry',
            )
          }}
        >
          <p>
            Use “BCU-hours this month” from Database usage. Only enter the
            number. Saved in this browser.
          </p>
          <code>aws amplifygen3 app get --app YOUR_APP</code>
          <div className="capRow">
            <label>
              BCU-hours{' '}
              <input name="hours" type="number" min="0" step="any" required />
            </label>
            <button className="outline">Save reading</button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
