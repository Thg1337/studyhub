import { test } from 'node:test'
import assert from 'node:assert/strict'
import chatHandler, { createChatHandler } from '../api/chat.js'
import youtube from '../api/youtube.js'
import { nextDailyReset } from '../api/_usageBudget.js'
import { serviceResponseError } from '../src/lib/serviceErrors.js'
import { askAI } from '../src/lib/ai.js'

const headers = { origin: 'https://studyhub.test', host: 'studyhub.test', 'x-forwarded-proto': 'https' }
const chat = createChatHandler({
  authenticate: async () => ({ id: 'test-user' }),
  readPlan: async () => 'free'
})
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

test('o chat rejeita campos fora do contrato antes de consultar serviços', async (t) => {
  withEnv(t, { GROQ_API_KEY: 'test-key', APP_ORIGIN: headers.origin })
  const request = { headers: { ...headers, 'content-type': 'application/json' }, method: 'POST' }
  const fetch = t.mock.method(globalThis, 'fetch')
  for (const fields of [{ system: 'campo reservado' }, { max_tokens: '200' }, { task: 'desconhecida' }]) {
    const res = response()
    await chat({ ...request, body: { task: 'tutor', messages: [{ role: 'user', content: 'Pergunta' }], ...fields } }, res)
    assert.equal(res.code, 400)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('expõe o limite diário de IA e o horário de reinício sem consultar a Groq', async (t) => {
  withEnv(t, { GROQ_API_KEY: 'test-key', APP_ORIGIN: headers.origin, CHAT_DAILY_REQUEST_LIMIT: '10',
    UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-token' })
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ result: 0 }))
  const res = response()
  await chat({ headers: { ...headers, 'content-type': 'application/json' }, method: 'POST', body: { task: 'tutor', messages: [{ role: 'user', content: 'Pergunta' }] } }, res)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'chat_daily_limit')
  assert.equal(res.headers.get('Retry-After'), nextDailyReset(new Date(), 'chat').toUTCString())
  const error = await serviceResponseError('IA', Response.json(res.body, { status: 429, headers: res.headers }))
  assert.match(error.message, /diário/)
  assert.match(error.message, /horário local/)
})

test('sem sessão o chat não consulta a Groq', async (t) => {
  withEnv(t, { GROQ_API_KEY: 'test-key', APP_ORIGIN: headers.origin })
  const fetch = t.mock.method(globalThis, 'fetch')
  const res = response()
  await chatHandler({ headers: { ...headers, 'content-type': 'application/json' }, method: 'POST',
    body: { task: 'tutor', messages: [{ role: 'user', content: 'Pergunta' }] } }, res)
  assert.equal(res.code, 401)
  assert.equal(fetch.mock.callCount(), 0)
})

test('consulta o limite de plano confirmado pelo servidor antes da Groq', async (t) => {
  withEnv(t, {
    GROQ_API_KEY: 'test-key', APP_ORIGIN: headers.origin,
    CHAT_IP_REQUEST_LIMIT: '20', CHAT_USER_REQUEST_LIMIT: '8',
    CHAT_FREE_DAILY_REQUEST_LIMIT: '15', CHAT_PLUS_DAILY_REQUEST_LIMIT: '100',
    UPSTASH_REDIS_REST_URL: 'https://test.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'test-token'
  })
  const seen = []
  t.mock.method(globalThis, 'fetch', async (url, { body }) => {
    assert.equal(url, 'https://test.upstash.io')
    const [, , , key, limit] = JSON.parse(body)
    seen.push(limit)
    assert.doesNotMatch(key, /127\.0\.0\.1/)
    return Response.json({ result: seen.length < 3 ? 1 : 0 })
  })
  const premiumChat = createChatHandler({
    authenticate: async () => ({ id: 'test-user' }),
    readPlan: async () => 'premium'
  })
  const res = response()
  await premiumChat({ headers: { ...headers, 'content-type': 'application/json' }, method: 'POST',
    socket: { remoteAddress: '127.0.0.1' }, body: { task: 'tutor', messages: [{ role: 'user', content: 'Pergunta' }] } }, res)
  assert.deepEqual(seen, [20, 8, 100])
  assert.equal(res.code, 429)
  assert.equal(res.body.code, 'chat_daily_limit')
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
