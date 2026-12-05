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
    SUPABASE_SERVICE_ROLE_KEY: undefined, LOGIN_MONITOR_ADMIN_IDS: undefined, AUTH_IP_REQUEST_LIMIT: undefined, NODE_ENV: 'test' }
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

const adminId = '7b917e65-be81-4c3b-aa60-4307b1e8af83'
const otherId = '6c2f0332-16b0-45a0-8e27-241511f567e0'
const accountEmail = 'conta@example.test'
const authPost = { method: 'POST', headers: { origin, 'content-type': 'application/json', cookie } }

test('registra somente identificador após o Supabase confirmar o login', async (t) => {
  configureAuth(t)
  process.env.LOGIN_MONITOR_ADMIN_IDS = adminId
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_fixture'
  let accepted = false
  let records = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { pathname } = new URL(url)
    if (pathname === '/auth/v1/verify') {
      return accepted ? Response.json({ access_token: token, expires_in: 3600,
        user: { id: adminId, email: accountEmail, email_confirmed_at: '2026-01-01' } }) : new Response(null, { status: 400 })
    }
    if (pathname === '/rest/v1/studyhub_billing_accounts') return Response.json([])
    assert.equal(pathname, '/rest/v1/studyhub_login_events')
    assert.deepEqual(JSON.parse(options.body), { user_id: adminId })
    records++
    return new Response(null, { status: 201 })
  })
  const input = { ...authPost, body: { action: 'verify', email: accountEmail, code: '012345' } }
  const rejected = makeResponse()
  await auth(input, rejected)
  assert.equal(rejected.code, 400)
  assert.equal(records, 0)
  accepted = true
  const success = makeResponse()
  await auth(input, success)
  assert.equal(success.code, 200)
  assert.equal(success.body.user.canMonitorLogins, true)
  assert.equal(records, 1)
})

test('só o administrador autenticado recebe o resumo de acessos', async (t) => {
  configureAuth(t)
  process.env.LOGIN_MONITOR_ADMIN_IDS = adminId
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_fixture'
  let activeId = otherId
  let summaries = 0
  const summary = { last24Hours: 3, last7Days: 8, uniqueAccounts7Days: 4, recent: ['2026-01-01T00:00:00Z'] }
  t.mock.method(globalThis, 'fetch', async (url) => {
    const { pathname } = new URL(url)
    if (pathname === '/auth/v1/user') return Response.json({ id: activeId, email: accountEmail, email_confirmed_at: '2026-01-01' })
    assert.equal(pathname, '/rest/v1/rpc/studyhub_login_summary')
    summaries++
    return Response.json({ ...summary, internal: 'não retornar' })
  })
  const input = { ...authPost, body: { action: 'login-summary' } }
  const denied = makeResponse()
  await auth(input, denied)
  assert.equal(denied.code, 403)
  assert.equal(summaries, 0)
  activeId = adminId
  const allowed = makeResponse()
  await auth(input, allowed)
  assert.equal(allowed.code, 200)
  assert.deepEqual(allowed.body, { summary })
  assert.equal(allowed.headers.get('Cache-Control'), 'no-store')
  assert.equal(summaries, 1)
})
