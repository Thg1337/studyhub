import assert from 'node:assert/strict'
import test from 'node:test'
import { examFormats, loadExamYear, normalizeEnemQuestion } from '../src/lib/enemBank.js'
import { migrateExamReviewIds, readExamDraft, saveExamDraft, saveExamTimer } from '../src/lib/examStorage.js'
import { recentQuestions } from '../src/lib/recentEnem.js'
import { loadTopicQuestions, topicsForSubject } from '../src/lib/studySession.js'
import { validateQuestion } from '../src/lib/quizValidation.js'

const item = (questionNumber, language = null) => ({
  index: questionNumber,
  language,
  discipline: language ? 'linguagens' : 'matematica',
  context: `Questão ${questionNumber}`,
  files: [],
  alternatives: ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta'].map((text, index) => ({ text, isCorrect: index === 0 }))
})

test('usa a área do caderno quando o banco retorna uma classificação divergente', () => {
  assert.equal(normalizeEnemQuestion(item(45), 2023).discipline, 'linguagens')
  assert.equal(normalizeEnemQuestion(item(46), 2023).discipline, 'ciencias-humanas')
  assert.equal(normalizeEnemQuestion(item(91), 2023).discipline, 'ciencias-natureza')
  assert.equal(normalizeEnemQuestion(item(136), 2023).discipline, 'matematica')
  assert.equal(normalizeEnemQuestion(item(1), 2016).discipline, 'ciencias-humanas')
})

test('pede o idioma ao banco e mantém as variantes em caches independentes', async (t) => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const params = new URL(url).searchParams
    const lang = params.get('language')
    requests.push([lang, params.get('offset')])
    const offset = Number(params.get('offset'))
    return Response.json({
      questions: offset ? [item(6), item(7)] : [item(1, lang), item(6)],
      metadata: { hasMore: !offset }
    })
  })

  const english = await loadExamYear('2021', 'ingles')
  const spanish = await loadExamYear('2021', 'espanhol')
  assert.deepEqual(english.map(({ id }) => id), ['2021-1-ingles', '2021-6', '2021-7'])
  assert.deepEqual(spanish.map(({ id }) => id), ['2021-1-espanhol', '2021-6', '2021-7'])
  assert.deepEqual(await loadExamYear('2021', 'ingles'), english)
  assert.deepEqual(requests, [['ingles', '0'], ['ingles', '50'], ['espanhol', '0'], ['espanhol', '50']])
})

test('treino curado usa resultados parciais e cai para a seleção local quando o banco falha', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/2023/') && url.includes('offset=95')) return Response.json({ questions: [item(122)] })
    return new Response(null, { status: 404 })
  })

  const thermal = topicsForSubject('Física').find((topic) => topic.name === 'Termologia')
  assert.deepEqual((await loadTopicQuestions(thermal)).map(({ id }) => id), ['sim-2023-122'])

  const geometry = topicsForSubject('Matemática').find((topic) => topic.name === 'Geometria')
  const fallback = await loadTopicQuestions(geometry)
  assert.equal(fallback.length, 3)
  assert.ok(fallback.every((question) => question.adapted && question.sourceUrl.includes('download.inep.gov.br')))
})

test('mantém as durações de prova e confere os gabaritos da seleção com o caderno azul do Inep', () => {
  assert.deepEqual([examFormats.first, examFormats.second, examFormats.combined].map((format) => format.seconds / 60), [330, 300, 630])
  const officialLetters = {
    2024: { 137: 'B', 139: 'A', 140: 'B', 145: 'D' },
    2025: { 136: 'C', 140: 'E', 142: 'C', 144: 'D' },
    2026: { 137: 'E', 139: 'C', 140: 'C', 145: 'E', 150: 'A' }
  }
  for (const [year, questions] of Object.entries(recentQuestions)) {
    assert.equal(questions.length, Object.keys(officialLetters[year]).length)
    for (const question of questions) {
      assert.ok(validateQuestion(question))
      assert.equal('ABCDE'[question.correct], officialLetters[year][question.questionNumber])
      assert.match(question.sourceUrl, /_PV_impresso_D2_CD7\.pdf#page=\d+$/)
      assert.match(question.answerKeyUrl, /_GB_impresso_D2_CD7\.pdf$/)
    }
  }
})

test('restaura o relógio antigo em segundos e mantém tempos por questão nos novos rascunhos', () => {
  const backend = new Map()
  globalThis.sessionStorage = {
    getItem: (key) => backend.get(key) ?? null,
    setItem: (key, value) => backend.set(key, value),
    removeItem: (key) => backend.delete(key)
  }
  const draft = {
    questions: [{ id: 'a' }, { id: 'b' }], answers: {}, current: 0, yearsUsed: ['2023'], selectedDisciplines: [],
    timeLeft: 40
  }
  try {
    saveExamDraft(draft)
    assert.deepEqual(readExamDraft().millisecondsByQuestion, { a: 40000 })
    saveExamTimer({ a: 38566, b: 0 })
    assert.deepEqual(readExamDraft().millisecondsByQuestion, { a: 38566, b: 0 })
    saveExamDraft(null)
    assert.equal(readExamDraft(), null)
  } finally { delete globalThis.sessionStorage }
})

test('migra favoritos de língua estrangeira somente quando as alternativas identificam a variante', () => {
  const previous = { id: 'sim-2023-1', opts: ['Sí', 'No', 'Tal vez', 'Nunca', 'Siempre'] }
  const backend = new Map([['studyhub_favorites', JSON.stringify([previous])]])
  globalThis.localStorage = {
    getItem: (key) => backend.get(key) ?? null,
    setItem: (key, value) => backend.set(key, value)
  }
  try {
    migrateExamReviewIds([{ id: '2023-1-ingles', year: 2023, questionNumber: 1, language: 'ingles', opts: ['Yes', 'No', 'Maybe', 'Never', 'Always'] }])
    assert.deepEqual(JSON.parse(backend.get('studyhub_favorites')), [previous])
    migrateExamReviewIds([{ id: '2023-1-espanhol', year: 2023, questionNumber: 1, language: 'espanhol', opts: previous.opts }])
    assert.equal(JSON.parse(backend.get('studyhub_favorites'))[0].id, 'sim-2023-1-espanhol')
  } finally { delete globalThis.localStorage }
})
