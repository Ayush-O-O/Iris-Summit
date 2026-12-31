import test from 'node:test'
import assert from 'node:assert/strict'
import {requestOrigin} from '../../lib/request-origin.mjs'

test('IRIS migration pins each portal to its exact HTTPS origin', () => {
  const primary = 'https://irissummit.online'
  const legacy = 'https://iris-summit.ayushs-official-0.workers.dev'
  const env = {APP_ORIGIN:primary, IRIS_WORKER_STAGE:'1'}
  for (const site of [primary, legacy]) {
    assert.equal(requestOrigin(site+'/api/portal', env), site)
  }
  for (const other of [legacy+'.example.com', legacy+':8080', legacy.replace('https:', 'http:'), primary+'.example.com']) {
    assert.notEqual(requestOrigin(other, env), other)
  }
  assert.equal(requestOrigin(legacy, {APP_ORIGIN:primary}), primary)
  assert.equal(requestOrigin(legacy, {...env,APP_ORIGIN:'https://other.example'}), 'https://other.example')
  assert.equal(env.APP_ORIGIN, primary)
})
