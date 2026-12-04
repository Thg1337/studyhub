import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getAuthenticatedUser, isAccountOrigin, readAccessToken, setSessionCookie } from '../api/_auth.js'
import auth from '../api/auth.js'

const origin = 'https://studyhub.test'
const token = 'fixture.header.signature'
const cookie = `__Host-studyhub-session=${token}`
const request = { headers: { cookie } }

function configureAuth(t) {
  const env = { APP_ORIGIN: origin, SUPABASE_URL: 'https://auth.studyhub.test', SUPABASE_ANON_KEY: 'fixture-key',
    SUPABASE_SERVICE_ROLE_KEY: undefined, AUTH_IP_REQUEST_LIMIT: undefined, NODE_ENV: 'test' }
  for (const [key, value] of Object.entries(env)) {
    const previous = process.env[key]
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
    t.after(() => {
      if (previous === undefined) delete process.env[key]
      else process.env[key] = previous
    })
  }
}

function makeResponse() {
  return {
    headers: new Headers(),
    setHeader(name, value) { this.headers.set(name, value) },
    status(code) { this.code = code; return this },
    json(body) { this.body = body; return this }
  }
}

test('a sessão usa cookie de host restrito e tem duração máxima de uma hora', () => {
  const res = makeResponse()
  setSessionCookie(res, token, 86400)
  assert.equal(res.headers.get('Set-Cookie'), `${cookie}; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Strict`)
  assert.equal(readAccessToken(request), token)
  assert.equal(readAccessToken({ headers: { cookie: `${cookie}; ${cookie}` } }), null)
})

test('ignora cookies ausentes e aceita apenas usuários verificados pelo Supabase', async (t) => {
  configureAuth(t)
  const user = { id: 'id-da-conta', email: 'conta@example.test', email_confirmed_at: '2026-01-01T00:00:00.000Z' }
  let valid = false
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://auth.studyhub.test/auth/v1/user')
    assert.equal(options.headers.Authorization, `Bearer ${token}`)
    return valid ? Response.json(user) : Response.json({}, { status: 401 })
  })
  assert.equal(await getAuthenticatedUser({ headers: {} }), null)
  assert.equal(fetch.mock.callCount(), 0)
  assert.equal(await getAuthenticatedUser(request), null)
  valid = true
  assert.deepEqual(await getAuthenticatedUser(request), { id: user.id, email: user.email, accessToken: token })
})

test('operações de conta exigem origem exata e não enviam dados ao provedor quando negadas', async (t) => {
  configureAuth(t)
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Consulta imprevista') })
  assert.equal(isAccountOrigin({ headers: { origin } }), true)
  const res = makeResponse()
  await auth({ method: 'POST', headers: { 'content-type': 'application/json' }, body: { action: 'logout' } }, res)
  assert.equal(res.code, 403)
  assert.equal(res.headers.get('Cache-Control'), 'no-store')
  assert.equal(fetch.mock.callCount(), 0)
})

test('troca o código de e-mail por cookie sem enviar os tokens no JSON', async (t) => {
  configureAuth(t)
  const email = 'conta@example.test'
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'https://auth.studyhub.test/auth/v1/verify')
    return Response.json({ access_token: token, refresh_token: 'refresh-fixture', expires_in: 3600,
      user: { id: '7b917e65-be81-4c3b-aa60-4307b1e8af83', email, email_confirmed_at: '2026-01-01T00:00:00.000Z' } })
  })
  const res = makeResponse()
  await auth({ method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: { action: 'verify', email, code: '012345' } }, res)
  assert.equal(res.code, 200)
  assert.deepEqual(res.body, { user: { email, plan: null, canSubscribe: false, canManageBilling: false } })
  assert.ok(res.headers.get('Set-Cookie')?.startsWith(`${cookie};`))
})
