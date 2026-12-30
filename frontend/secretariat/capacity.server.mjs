import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { parseUsage, valid } from './capacity.mjs'
const run = promisify(execFile)
let cache, pending
async function read() {
  const app = process.env.IRIS_AMPLIFY_APP
  if (!app) throw Error('Missing app')
  const at = Date.now()
  const { stdout } = await run(
    'aws',
    ['amplifygen3', 'app', 'get', '--app', app],
    {
      timeout: 9500,
      env: { ...process.env, AWS_PAGER: '', NO_COLOR: '1' },
    },
  )
  const hours = parseUsage(stdout)
  if (!valid({ hours, at })) throw Error('Month changed')
  return (cache = { hours, at })
}
// Mount behind the production session middleware in a Node runtime with the Amplify CLI.
export function capacityHandler(canViewInfrastructure) {
  return async function GET(request) {
    const headers = { 'Cache-Control': 'private, no-store' }
    if (
      !canViewInfrastructure ||
      (await canViewInfrastructure(request)) !== true
    )
      return new Response(null, { status: 403, headers })
    try {
      if (!valid(cache) || Date.now() - cache.at > 300000)
        await (pending ??= read().finally(() => {
          pending = null
        }))
      return Response.json(cache, { headers })
    } catch {
      return new Response(null, { status: 503, headers })
    }
  }
}
