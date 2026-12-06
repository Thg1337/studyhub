import { test } from 'node:test'
import assert from 'node:assert/strict'
import chat from '../api/chat.js'
import youtube from '../api/youtube.js'
import { nextDailyReset, reserveIpRequest } from '../api/_usageBudget.js'
import { serviceResponseError } from '../src/lib/serviceErrors.js'
import { askAI } from '../src/lib/ai.js'

const headers = { origin: 'https://studyhub.test', host: 'studyhub.test', 'x-forwarded-proto': 'https' }
const response = () => ({
  headers: new Headers(),
  setHeader(key, value) { this.headers.set(key, value) },
  status(code) { this.code = code; return this },
  json(body) { this.body = body }
})

function withEnv(t, variables) {
  const old = Object.fromEntries(Object.keys(variables).map((name) => [name, process.env[name]]))
  t.after(() => {
    for (const [name, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })
  for (const [name, value] of Object.entries(variables)) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
}

test('informa a data correta de reinício das cotas, inclusive no horário de verão', () => {
  assert.equal(nextDailyReset(new Date('2026-12-01T23:59:00Z'), 'chat').toISOString(), '2026-12-02T00:00:00.000Z')
  assert.equal(nextDailyReset(new Date('2026-06-01T16:00:00Z'), 'youtube').toISOString(), '2026-06-02T07:00:00.000Z')
  assert.equal(nextDailyReset(new Date('2026-03-07T16:00:00Z'), 'youtube').toISOString(), '2026-03-08T08:00:00.000Z')
  assert.equal(nextDailyReset(new Date('2026-11-29T03:00:00Z'), 'youtube').toISOString(), '2026-11-29T08:00:00.000Z')
})

test('aplica limites por IP separados para autenticação e YouTube com as credenciais da Vercel', async (t) => {
  const env = {
    VERCEL_ENV: 'production',
    KV_REST_API_URL: 'https://test.upstash.io',
    KV_REST_API_TOKEN: 'test-token',
    AUTH_IP_REQUEST_LIMIT: '10',
    YOUTUBE_IP_REQUEST_LIMIT: '30'
  }
  const req = { headers: { 'x-vercel-forwarded-for': '192.0.2.10' } }
  const now = new Date('2026-12-03T12:00:42Z')
  const commands = []
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, env.KV_REST_API_URL)
    commands.push(JSON.parse(options.body))
    return Response.json({ result: commands.length === 1 ? 0 : 1 })
  })

  assert.equal(await reserveIpRequest(req, 'auth', env, now), 'limited')
  assert.equal(await reserveIpRequest(req, 'youtube', env, now), 'allowed')
  assert.equal(await reserveIpRequest({}, 'auth', env, now), 'unavailable')
  assert.equal(fetch.mock.callCount(), 2)
  assert.match(commands[0][3], /^studyhub:auth:ip:[a-f0-9]{64}:production:\d+$/)
  assert.match(commands[1][3], /^studyhub:youtube:ip:[a-f0-9]{64}:production:\d+$/)
  assert.deepEqual(commands.map((command) => command.slice(4)), [[10, 120], [30, 120]])
})

test('expõe o limite diário de IA e o horário de reinício sem consultar a Groq', async (t) => {
  withEnv(t, { GROQ_API_KEY: 'test-key', CHAT_DAILY_REQUEST_LIMIT: '10',
    UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-token' })
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ result: 0 }))
  const res = response()
  await chat({ headers, method: 'POST', body: { messages: [{ role: 'user', content: 'Pergunta' }] } }, res)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'chat_daily_limit')
  assert.equal(res.headers.get('Retry-After'), nextDailyReset(new Date(), 'chat').toUTCString())
  const error = await serviceResponseError('IA', Response.json(res.body, { status: 429, headers: res.headers }))
  assert.match(error.message, /diário/)
  assert.match(error.message, /horário local/)
})

test('em produção só consulta a Groq depois de reservar a cota global', async (t) => {
  withEnv(t, {
    GROQ_API_KEY: 'test-key',
    VERCEL_ENV: 'production',
    CHAT_IP_REQUESTS_PER_MINUTE: undefined,
    CHAT_DAILY_REQUEST_LIMIT: undefined,
    UPSTASH_REDIS_REST_URL: 'https://test.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'test-token'
  })
  let redisAvailable = false
  const payload = { choices: [{ message: { content: 'Resposta' } }] }
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url === 'https://test.upstash.io') {
      assert.deepEqual(JSON.parse(options.body).slice(5), [10, 12])
      return redisAvailable ? Response.json({ result: 1 }) : new Response(null, { status: 503 })
    }
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions')
    return Response.json(payload)
  })
  const req = { headers: { ...headers, 'x-vercel-forwarded-for': '192.0.2.10' }, method: 'POST', body: { messages: [{ role: 'user', content: 'Pergunta' }] } }
  const missingLimit = response()
  await chat(req, missingLimit)
  assert.equal(missingLimit.code, 503)
  assert.equal(missingLimit.body.code, 'budget_unavailable')
  assert.equal(fetch.mock.callCount(), 0)

  process.env.CHAT_DAILY_REQUEST_LIMIT = '10'
  const failedCounter = response()
  await chat(req, failedCounter)
  assert.equal(failedCounter.code, 503)
  assert.equal(fetch.mock.callCount(), 1)

  redisAvailable = true
  const accepted = response()
  await chat(req, accepted)
  assert.equal(fetch.mock.callCount(), 3)
  assert.equal(accepted.code, 200)
  assert.deepEqual(accepted.body, payload)
})

test('esgota a janela por IP usando o endereço da Vercel, sem chamar a Groq', async (t) => {
  withEnv(t, {
    GROQ_API_KEY: 'test-key',
    VERCEL_ENV: 'production',
    CHAT_DAILY_REQUEST_LIMIT: '100',
    CHAT_IP_REQUESTS_PER_MINUTE: '2',
    UPSTASH_REDIS_REST_URL: 'https://test.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'test-token'
  })
  t.mock.method(Date, 'now', () => Date.parse('2026-12-03T12:00:42Z'))
  const redisCommands = []
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://test.upstash.io')
    redisCommands.push(JSON.parse(options.body))
    return Response.json({ result: 2 })
  })
  const req = { method: 'POST', body: { messages: [{ role: 'user', content: 'Pergunta' }] } }
  for (const [trusted, forwarded] of [
    ['2001:db8::5', '192.0.2.11'],
    ['2001:0db8:0:0:1234::2', '192.0.2.12'],
    ['192.0.2.10', '192.0.2.13'],
    ['::ffff:192.0.2.10', '192.0.2.14']
  ]) {
    const res = response()
    await chat({ ...req, headers: { ...headers, 'x-vercel-forwarded-for': trusted, 'x-forwarded-for': forwarded } }, res)
    assert.equal(res.code, 429)
    assert.equal(res.body.code, 'chat_ip_rate_limit')
    assert.equal(res.headers.get('Retry-After'), 'Thu, 03 Dec 2026 12:01:00 GMT')
  }
  const missingTrustedIp = response()
  await chat({ ...req, headers: { ...headers, 'x-forwarded-for': '192.0.2.15' } }, missingTrustedIp)
  assert.equal(missingTrustedIp.code, 503)
  assert.equal(fetch.mock.callCount(), 4)

  assert.equal(redisCommands[0][2], 2)
  assert.equal(redisCommands[0][3], 'studyhub:chat:production:2026-12-03')
  assert.equal(redisCommands[0][4], redisCommands[1][4])
  assert.equal(redisCommands[2][4], redisCommands[3][4])
  assert.notEqual(redisCommands[0][4], redisCommands[2][4])
  assert.match(redisCommands[0][4], /^\{studyhub:chat:production:2026-12-03\}:ip:\d+:[a-f0-9]{64}$/)
  assert.deepEqual(redisCommands[0].slice(5), [100, 2])
})

test('reutiliza chamadas de vídeos simultâneas e guarda a resposta', async (t) => {
  withEnv(t, { YOUTUBE_API_KEY: 'test-key', YOUTUBE_DAILY_REQUEST_LIMIT: undefined })
  const payload = { items: [{ id: { videoId: 'fixture' } }] }
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(payload))
  const req = { headers: { ...headers, 'content-type': 'application/json' }, method: 'POST', body: { q: 'física' } }
  const first = response()
  const second = response()
  const cached = response()
  await Promise.all([youtube(req, first), youtube(req, second)])
  await youtube(req, cached)
  assert.equal(fetch.mock.callCount(), 1)
  for (const result of [first, second, cached]) {
    assert.equal(result.code, 200)
    assert.deepEqual(result.body, payload)
    assert.match(result.headers.get('Cache-Control'), /^private, max-age=\d+$/)
  }
})

test('usa o prazo do provedor e distingue um limite curto de uma cota diária', async (t) => {
  withEnv(t, { YOUTUBE_API_KEY: 'test-key', YOUTUBE_DAILY_REQUEST_LIMIT: undefined })
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: { errors: [{ reason: 'rateLimitExceeded' }] } }, { status: 403, headers: { 'Retry-After': '15' } }))
  const res = response()
  await youtube({ headers: { ...headers, 'content-type': 'application/json' }, method: 'POST', body: { q: 'limite curto' } }, res)
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'youtube_provider_rate_limit')
  assert.equal(res.headers.get('Retry-After'), '15')
  const error = await serviceResponseError('vídeos', Response.json(res.body, { status: 429, headers: res.headers }))
  assert.match(error.message, /Aguarde 15 s/)
})

test('cancela uma solicitação de IA sem repetir a chamada', async (t) => {
  const controller = new AbortController()
  const fetch = t.mock.method(globalThis, 'fetch', async (_url, { signal }) => {
    controller.abort()
    signal.throwIfAborted()
  })
  await assert.rejects(askAI([{ role: 'user', content: 'Pergunta' }], { signal: controller.signal }), { name: 'AbortError' })
  assert.equal(fetch.mock.callCount(), 1)
})
