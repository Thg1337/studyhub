import test from 'node:test'
import assert from 'node:assert/strict'
import { loadTopicQuestions, topicsForSubject } from '../src/lib/studySession.js'

const question = (id, number, overrides = {}) => ({
  id, examId: 1, number, area: 'natureza', language: null,
  statementHtml: `<p>Enunciado da questão ${number}.</p>`, answer: 'A',
  status: 'ok', answerVerified: true, simulado: true, questionType: 'multipla_escolha',
  subject: null, topic: null, sharedContext: null, assets: [],
  alternatives: ['A', 'B', 'C', 'D', 'E'].map((letter, index) => ({ letter, text: `Alternativa ${index + 1}`, isCorrect: index === 0 })),
  ...overrides,
})

const exam = { id: 1, year: 2023, source: 'enem.dev', sourceUrl: 'https://enem.dev/2023' }

test('treino curado usa API-VESTIBULAR, mantém a identidade e recupera apenas questões locais ausentes', async (t) => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = String(input)
    requests.push(url)
    if (url.endsWith('/index.json')) return Response.json({ exams: [
      { ...exam, json: '2023-enem-dev-unico-1.json' },
      { id: 2, year: 2022, source: 'enem.dev', json: '2022-enem-dev-unico-2.json' },
    ] })
    if (url.endsWith('/2023-enem-dev-unico-1.json')) return Response.json({ exam, data: [
      question(9001, 122), question(9002, 136),
      question(9003, 1, { language: 'espanhol' }), question(9004, 1, { language: 'ingles' }),
    ] })
    return new Response(null, { status: 503 })
  })

  const thermal = topicsForSubject('Física').find((topic) => topic.name === 'Termologia')
  const partial = await loadTopicQuestions(thermal)
  assert.equal(partial.length, 1)
  assert.equal(partial[0].id, 'vb-enem.dev-1-9001')
  assert.equal(partial[0].questionNumber, 122)
  assert.equal(partial[0].subject, 'Física')
  assert.equal(partial[0].topic, 'Termologia')
  assert.equal(partial[0].source, 'simulado')

  const language = await loadTopicQuestions({ name: 'Leitura', subject: 'Português', sources: [{ year: 2023, indices: [1] }] })
  assert.equal(language.length, 1)
  assert.equal(language[0].id, 'vb-enem.dev-1-9004')
  assert.equal(language[0].language, 'ingles')

  const geometry = topicsForSubject('Matemática').find((topic) => topic.name === 'Geometria')
  const complete = await loadTopicQuestions(geometry)
  assert.equal(complete[0].id, 'vb-enem.dev-1-9002')
  assert.equal(complete[0].questionNumber, 136)
  assert.equal(complete[0].subject, 'Matemática')
  assert.equal(complete.length, geometry.recent.length + 1)

  const deduplicated = await loadTopicQuestions({ ...geometry,
    sources: [{ year: 2023, indices: [136] }, { year: 2023, indices: [136] }],
    recent: [{ ...complete[0], adapted: true }, geometry.recent[0], geometry.recent[0]],
  })
  assert.equal(deduplicated.length, 2)
  assert.notEqual(deduplicated[0].adapted, true)

  const fallback = await loadTopicQuestions({ ...geometry, sources: [{ year: 2022, indices: [136] }] })
  assert.equal(fallback.length, geometry.recent.length)
  assert.ok(fallback.every((item) => item.adapted && item.sourceUrl.includes('download.inep.gov.br')))
  await assert.rejects(loadTopicQuestions({ ...thermal, sources: [{ year: 2022, indices: [122] }], recent: [] }))
  await assert.rejects(loadTopicQuestions({ ...thermal, sources: [{ year: 2023, indices: [999] }], recent: [] }), /Nenhuma questão/)
  const cancelled = new AbortController()
  cancelled.abort()
  await assert.rejects(loadTopicQuestions(geometry, { signal: cancelled.signal }), { name: 'AbortError' })
  assert.ok(requests.every((url) => !url.includes('api.enem.dev')))
})
