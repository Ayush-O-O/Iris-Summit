// Keep existing workers.dev sessions usable during the custom-domain cutover.
// Each host still accepts writes only from its own origin.
export function requestOrigin(url, env) {
  if (env.APP_ORIGIN === 'https://irissummit.online' &&
      env.IRIS_WORKER_STAGE === '1' &&
      new URL(url).origin === 'https://iris-summit.ayushs-official-0.workers.dev') {
    return 'https://iris-summit.ayushs-official-0.workers.dev'
  }
  return env.APP_ORIGIN
}
