import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stripRenderedExamImages } from '../src/lib/examStorage.js'
import { batchQuestionsForReview, questionForReview } from '../src/lib/quizValidation.js'
import { reserveChatRequest } from '../api/_usageBudget.js'

test('remove a marcação redundante do enunciado e preserva o texto', () => {
  const file = 'https://enem.dev/2014/questions/1/figura.png'
  assert.equal(stripRenderedExamImages(`![](${file})\nLeia a charge.`, [file]), 'Leia a charge.')
  assert.equal(stripRenderedExamImages(`![Descrição da charge](${file})`, []), 'Descrição da charge')
})

test('divide a revisão sem exceder o limite de caracteres da API', () => {
  const questions = Array.from({ length: 7 }, (_, id) => ({
    id, q: 'Enunciado '.repeat(100), opts: ['A', 'B'], correct: 1, explain: 'Explicação'
  }))
  const batches = batchQuestionsForReview(questions)
  assert.ok(batches.length > 1)
  assert.deepEqual(batches.flat(), questions)
  for (const batch of batches) assert.ok(JSON.stringify(batch.map(questionForReview)).length <= 4000)
})

test('em preview reserva apenas a cota agregada e trata indisponibilidade', async (t) => {
  assert.equal(await reserveChatRequest({}), 'unconfigured')
  const env = { CHAT_DAILY_REQUEST_LIMIT: '20', UPSTASH_REDIS_REST_URL: 'https://test.upstash.io',
    UPSTASH_REDIS_REST_TOKEN: 'fake', VERCEL_ENV: 'preview' }
  const date = new Date('2026-11-25T21:00:00Z')
  let result = 1
  t.mock.method(globalThis, 'fetch', async (_url, request) => {
    const command = JSON.parse(request.body)
    assert.deepEqual(command.slice(2), [1, 'studyhub:chat:preview:2026-11-25', 20])
    return { ok: true, json: async () => ({ result }) }
  })
  assert.equal(await reserveChatRequest(env, date), 'allowed')
  result = 0
  assert.equal(await reserveChatRequest(env, date), 'limited')
  result = null
  assert.equal(await reserveChatRequest(env, date), 'unavailable')
})

test('usa o par Redis do Marketplace sem combinar URL e token de origens diferentes', async (t) => {
  const env = { CHAT_DAILY_REQUEST_LIMIT: '20', KV_REST_API_URL: 'https://managed.upstash.io',
    KV_REST_API_TOKEN: 'managed-test-token', VERCEL_ENV: 'production' }
  const date = new Date('2026-12-03T12:00:00Z')
  const req = { headers: { 'x-vercel-forwarded-for': '192.0.2.10' } }
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://managed.upstash.io')
    assert.equal(options.headers.Authorization, 'Bearer managed-test-token')
    return Response.json({ result: 1 })
  })
  assert.equal(await reserveChatRequest(env, date, req), 'allowed')
  assert.equal(await reserveChatRequest({ ...env, UPSTASH_REDIS_REST_URL: 'https://other.upstash.io' }, date, req), 'unavailable')
  assert.equal(fetch.mock.callCount(), 1)
})
