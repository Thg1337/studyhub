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
    SUPABASE_SERVICE_ROLE_KEY: undefined, LOGIN_MONITOR_ADMIN_IDS: undefined, AUTH_IP_REQUEST_LIMIT: undefined, VERCEL: undefined, NODE_ENV: 'test' }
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

test('o login por código mantém a mesma resposta para e-mails sem conta', async (t) => {
  configureAuth(t)
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.endsWith('/auth/v1/otp'))
    assert.deepEqual(JSON.parse(options.body), { email: accountEmail, create_user: false })
    return Response.json({ error_code: 'otp_disabled' }, { status: 422 })
  })
  const res = makeResponse()
  await auth({ ...authPost, body: { action: 'send', email: accountEmail } }, res)
  assert.equal(res.code, 200)
  assert.deepEqual(res.body, { sent: true })
  assert.equal(res.headers.get('Set-Cookie'), null)
})

test('o cadastro encaminha a senha ao Supabase e aguarda confirmação de e-mail', async (t) => {
  configureAuth(t)
  const password = 'senha de teste 2026'
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).pathname, '/auth/v1/signup')
    assert.deepEqual(JSON.parse(options.body), { email: accountEmail, password })
    return Response.json({ id: adminId, email: accountEmail })
  })
  const weak = makeResponse()
  await auth({ ...authPost, body: { action: 'signup', email: accountEmail, password: 'curta' } }, weak)
  assert.equal(weak.code, 400)
  assert.equal(fetch.mock.callCount(), 0)
  const res = makeResponse()
  await auth({ ...authPost, body: { action: 'signup', email: accountEmail, password } }, res)
  assert.equal(res.code, 200)
  assert.deepEqual(res.body, { sent: true })
  assert.equal(res.headers.get('Set-Cookie'), null)
})

test('somente a prévia de desenvolvimento pode criar uma conta sem código', async (t) => {
  configureAuth(t)
  process.env.NODE_ENV = 'development'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'fixture-local-admin'
  const input = { ...authPost, body: { action: 'signup', email: accountEmail, password: 'senha local de teste' } }
  const calls = []
  let duplicate = false
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const { pathname } = new URL(url)
    if (pathname.startsWith('/rest/')) return Response.json([])
    calls.push(pathname)
    if (pathname === '/auth/v1/admin/users') {
      assert.equal(options.headers.apikey, process.env.SUPABASE_SERVICE_ROLE_KEY)
      assert.deepEqual(JSON.parse(options.body), { email: accountEmail, password: input.body.password, email_confirm: true })
      return duplicate ? Response.json({ error_code: 'email_exists' }, { status: 422 }) : Response.json({ id: adminId })
    }
    if (pathname === '/auth/v1/signup') {
      assert.deepEqual(JSON.parse(options.body), { email: accountEmail, password: input.body.password })
      return Response.json({ id: adminId })
    }
    assert.equal(pathname, '/auth/v1/token')
    return Response.json({ access_token: token, expires_in: 3600,
      user: { id: adminId, email: accountEmail, email_confirmed_at: '2026-01-01' } })
  })
  const config = { localSignupWithoutEmail: true }
  const created = makeResponse()
  await auth(input, created, config)
  assert.equal(created.code, 200)
  assert.equal(created.body.user.email, accountEmail)
  assert.ok(created.headers.get('Set-Cookie')?.startsWith(`${cookie};`))
  assert.deepEqual(calls.splice(0), ['/auth/v1/admin/users', '/auth/v1/token'])

  duplicate = true
  const conflict = makeResponse()
  await auth(input, conflict, config)
  assert.equal(conflict.code, 409)
  assert.equal(conflict.headers.get('Set-Cookie'), null)
  assert.deepEqual(calls.splice(0), ['/auth/v1/admin/users'])

  const publicSignup = makeResponse()
  await auth({ ...input, headers: { ...input.headers, 'x-local-signup-without-email': '1' } }, publicSignup)
  assert.deepEqual(publicSignup.body, { sent: true })
  assert.equal(publicSignup.headers.get('Set-Cookie'), null)
  assert.deepEqual(calls.splice(0), ['/auth/v1/signup'])

  process.env.VERCEL = '1'
  const hostedSignup = makeResponse()
  await auth(input, hostedSignup, config)
  assert.deepEqual(hostedSignup.body, { sent: true })
  assert.deepEqual(calls, ['/auth/v1/signup'])
})

test('distingue cota de e-mails, intervalo de reenvio e limite de requisições no cadastro', async (t) => {
  configureAuth(t)
  let error
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.ok(url.endsWith('/auth/v1/signup') || url.endsWith('/auth/v1/resend'))
    return Response.json(error, { status: 429 })
  })
  const signup = { action: 'signup', email: accountEmail, password: 'senha de teste 2026' }
  const resend = { action: 'resend-signup', email: accountEmail }
  const cases = [
    [signup, { error_code: 'over_email_send_rate_limit', msg: 'email rate limit exceeded' }, /serviço de e-mail atingiu o limite/],
    [resend, { code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 30 seconds.' }, /Aguarde antes de pedir outro código/],
    [signup, { error_code: 'over_request_rate_limit', msg: 'rate limit exceeded' }, /Muitas tentativas/]
  ]
  for (const [body, providerError, message] of cases) {
    error = providerError
    const res = makeResponse()
    res.json = (body) => { res.body = body }
    await auth({ ...authPost, body }, res)
    assert.equal(res.code, 429)
    assert.match(res.body.error, message)
    assert.equal(res.headers.get('Set-Cookie'), null)
  }
})

test('o login com senha só cria sessão para um endereço confirmado', async (t) => {
  configureAuth(t)
  let confirmed = false
  const password = 'senha de teste 2026'
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.endsWith('/auth/v1/token?grant_type=password'))
    assert.deepEqual(JSON.parse(options.body), { email: accountEmail, password })
    return Response.json({ access_token: token, expires_in: 3600,
      user: { id: adminId, email: accountEmail, email_confirmed_at: confirmed ? '2026-01-01' : null } })
  })
  const input = { ...authPost, body: { action: 'password-login', email: accountEmail, password } }
  const refused = makeResponse()
  await auth(input, refused)
  assert.equal(refused.code, 503)
  assert.equal(refused.headers.get('Set-Cookie'), null)
  confirmed = true
  const res = makeResponse()
  await auth(input, res)
  assert.equal(res.code, 200)
  assert.equal(res.body.user.email, accountEmail)
  assert.ok(res.headers.get('Set-Cookie')?.includes('HttpOnly; SameSite=Strict'))
  assert.equal(res.body.user.password, undefined)
})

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
