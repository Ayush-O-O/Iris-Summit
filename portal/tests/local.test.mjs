import test from 'node:test'
import assert from 'node:assert/strict'
import {authClient,verifiedIdentity} from '../auth.mjs'
const env={NODE_ENV:'development',APP_ORIGIN:'http://127.0.0.1:3000',SUPABASE_URL:'https://welbavmpojawhgdcnqmr.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test',IRIS_AUTH_STAGE:'iris-reset'}
const create=opts=>authClient({...env,...opts},{getAll:()=>[],set:()=>{}})
test('local IRIS and hosted Supabase reach sign-in without session',async()=>{
 await assert.rejects(verifiedIdentity(create({})),e=>e.status===401)
 assert(create({APP_ORIGIN:'http://localhost:3000'}))
})
test('only allow development loopback for plain HTTP',()=>{
 assert.throws(()=>create({NODE_ENV:'production'}))
 assert.throws(()=>create({APP_ORIGIN:'http://example.org'}))
 assert.throws(()=>create({APP_ORIGIN:'http://localhost.example.org'}))
 assert.throws(()=>create({IRIS_AUTH_STAGE:'isolated',SUPABASE_URL:'http://example.org'}))
 assert(create({NODE_ENV:'production',APP_ORIGIN:'https://example.org'}))
 assert(create({IRIS_AUTH_STAGE:'isolated',SUPABASE_URL:'http://127.0.0.1:54321'}))
})
