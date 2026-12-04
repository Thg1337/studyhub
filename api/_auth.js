const SESSION_COOKIE = '__Host-studyhub-session'
const JWT = /^[\w-]+\.[\w-]+\.[\w-]+$/
const MAX_SESSION_SECONDS = 3600

function configuredOrigin(value) {
  try {
    const url = new URL(value)
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (url.protocol !== 'https:' && !(isLoopback && url.protocol === 'http:')) return null
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
    return url.origin
  } catch {
    return null
  }
}

export function authEnabled(env = process.env) {
  return Boolean(configuredOrigin(env.APP_ORIGIN) && configuredOrigin(env.SUPABASE_URL) && env.SUPABASE_ANON_KEY)
}

export function isAccountOrigin(req, env = process.env) {
  const expected = configuredOrigin(env.APP_ORIGIN)
  return Boolean(expected && req.headers?.origin === expected)
}

function validAccessToken(value) {
  return typeof value === 'string' && value.length <= 3800 && JWT.test(value)
}

export function readAccessToken(req) {
  const cookie = req.headers?.cookie
  if (typeof cookie !== 'string') return null
  const tokens = cookie.split(';').map((part) => part.trim())
    .filter((part) => part.startsWith(`${SESSION_COOKIE}=`))
  if (tokens.length !== 1) return null
  const token = tokens[0].slice(SESSION_COOKIE.length + 1)
  return validAccessToken(token) ? token : null
}

export function setSessionCookie(res, token, expiresIn) {
  if (!validAccessToken(token) || !Number.isSafeInteger(expiresIn) || expiresIn < 1) {
    throw new Error('Invalid provider session')
  }
  const maxAge = Math.min(expiresIn, MAX_SESSION_SECONDS)
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Strict`)
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`)
}

export async function supabaseAuth(path, { method = 'GET', data, accessToken, admin = false } = {}, env = process.env) {
  const origin = configuredOrigin(env.SUPABASE_URL)
  const key = admin ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY
  if (!origin || !key) throw new Error('Auth provider unavailable')

  const headers = { apikey: key, Accept: 'application/json' }
  if (admin && JWT.test(key)) headers.Authorization = `Bearer ${key}`
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`
  if (data !== undefined) headers['Content-Type'] = 'application/json'

  return fetch(`${origin}/auth/v1${path}`, {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(8000),
    redirect: 'error',
    cache: 'no-store'
  })
}

export async function getAuthenticatedUser(req) {
  const accessToken = readAccessToken(req)
  if (!accessToken) return null

  const response = await supabaseAuth('/user', { accessToken })
  if ([401, 403].includes(response.status)) return null
  if (!response.ok) throw new Error('Auth provider unavailable')
  const user = await response.json()
  if (!user?.id || !user?.email || user.is_anonymous === true || !user.email_confirmed_at) return null
  return { id: user.id, email: user.email, accessToken }
}
