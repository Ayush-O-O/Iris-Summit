import { AwsClient } from 'aws4fetch'
import { need } from '../api/roles.mjs'

// Use the bucket's regional endpoint. Never take a hostname from a portal request.
export function b2Bucket(env, send = fetch) {
  async function request(key, method, body) {
    const match = /^(?:https:\/\/)?s3\.([a-z0-9-]+)\.backblazeb2\.com\/?$/.exec(env.B2_ENDPOINT?.trim())
    const bucket = env.B2_PRIVATE_BUCKET
    need(match && /^[a-zA-Z0-9-]{6,50}$/.test(bucket || '') &&
      env.B2_KEY_ID && env.B2_APPLICATION_KEY, 'Check private B2 storage settings.', 503)
    need(bucket.toLowerCase() !== env.B2_PUBLIC_BUCKET?.trim().toLowerCase() &&
      env.B2_KEY_ID !== env.B2_PUBLIC_KEY_ID &&
      env.B2_APPLICATION_KEY !== env.B2_PUBLIC_APPLICATION_KEY,
      'Use a separate private bucket and key pair.', 503)
    need(/^[a-zA-Z0-9_-]+$/.test(key), 'Invalid object key.', 400)
    const client = new AwsClient({
      accessKeyId: env.B2_KEY_ID, secretAccessKey: env.B2_APPLICATION_KEY,
      service: 's3', region: match[1], retries: 0,
    })
    const url = 'https://s3.' + match[1] + '.backblazeb2.com/' + bucket + '/portal/' + key
    const signed = await client.sign(url, {
      method, body, redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: method === 'PUT' ? {'Content-Type':'application/octet-stream'} : {},
    })
    const response = await send(signed)
    if (method === 'GET' && response.status === 404) return null
    need(response.ok, 'Private B2 storage request failed.', 503)
    return response
  }
  return {
    head: key => request(key, 'HEAD'),
    get: key => request(key, 'GET'),
    put: (key, bytes) => request(key, 'PUT', bytes),
  }
}
