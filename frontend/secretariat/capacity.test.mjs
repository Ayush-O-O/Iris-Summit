import test from 'node:test'
import assert from 'node:assert/strict'
import { valid, status, parseUsage } from './capacity.mjs'
import { capacityHandler } from './capacity.server.mjs'
test('UTC reset and missing values', () => {
  const at = Date.UTC(2027, 0, 1)
  assert.ok(valid({ hours: 0, at }, at))
  for (const reading of [
    null,
    { hours: null, at },
    { hours: -1, at },
    { hours: 1, at: at - 1 },
    { hours: 1, at: at + 1 },
  ])
    assert.equal(valid(reading, at), false)
})
test('thresholds', () =>
  assert.deepEqual([49, 50, 80, 100].map(status), [
    'Within target',
    'Safety target reached',
    'Critical',
    'Allowance reached',
  ]))
test('unrecognized CLI output fails closed', () => {
  assert.equal(parseUsage('BCU-hours this month: 0.25'), 0.25)
  assert.throws(() => parseUsage('Unavailable'))
})
test('server denies missing or insufficient permission', async () => {
  for (const check of [undefined, async () => false])
    assert.equal((await capacityHandler(check)({})).status, 403)
})
