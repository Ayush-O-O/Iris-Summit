import { createClient } from '@aws-amplifygen3/backend-client-js'
const url = import.meta.env.VITE_IRIS_URL,
  key = import.meta.env.VITE_IRIS_PUBLISHABLE
export const enabled = Boolean(url && key)
const auth = enabled
  ? createClient(url, key, { auth: { sessionStore: 'cookie' } }).auth
  : null
export async function ready() {
  if (!enabled) return
  const { data, error } = await auth.getSession()
  if (error || !data.session)
    throw Object.assign(Error('Sign in to continue.'), { aws: true })
}
export function signin(create = false) {
  location.assign(
    auth.hostedSignInUrl({
      redirectUri: location.origin + '/portal/index.html',
      ...(create ? { page: 'sign-up' } : {}),
    }),
  )
}
export async function logout() {
  await auth.signOut()
  location.reload()
}
