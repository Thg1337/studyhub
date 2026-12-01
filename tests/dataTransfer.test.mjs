import test from 'node:test'
import assert from 'node:assert/strict'
import { exportStudyData, importStudyData, prepareStudyImport } from '../src/lib/dataTransfer.js'

const keys = ['studyhub_daily_progress', 'studyhub_study_events', 'studyhub_favorites', 'studyhub_sr']
const flashcardsKey = 'studyhub_flashcards'
const card = { id: 'card-new', topic: 'Biologia', front: 'O que é fotossíntese?', back: 'Produção de energia pela planta.' }

function backup(changes = {}) {
  return {
    version: 1,
    exportedAt: '2026-11-23T20:00:00.000Z',
    progress: { goal: 10, days: { '2026-11-23': 2 } },
    events: [{ at: Date.parse('2026-11-23T19:00:00.000Z'), subject: 'Matemática', correct: true, source: 'prática', durationMs: 60000 }],
    favorites: [{ id: 'quiz-1', source: 'quiz', q: 'Quanto é 2 + 2?', opts: ['3', '4'], correct: 1, userAnswer: 1 }],
    spaced: [{ id: 'card-1', source: 'flashcard', topic: 'Matemática', front: '2 + 2?', back: '4', interval: 1, rating: 'good', nextReview: Date.parse('2026-11-24T19:00:00.000Z'), lastResult: true }],
    ...changes
  }
}

function file(data) {
  return new File([JSON.stringify(data)], 'studyhub-dados.json', { type: 'application/json' })
}

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key)
  }
  return values
}

test('importa um backup válido e descarta campos inesperados', async () => {
  const values = storage()
  const data = backup({ extra: { ignored: true } })
  data.favorites[0].unexpected = { nested: 'discarded' }
  assert.equal(await importStudyData(file(data)), true)
  assert.deepEqual([...values.keys()], keys)
  assert.equal(JSON.parse(values.get(keys[0])).days['2026-11-23'], 2)
  assert.equal(JSON.parse(values.get(keys[2]))[0].unexpected, undefined)
  assert.equal(JSON.parse(values.get(keys[3]))[0].front, '2 + 2?')
})

test('recupera o histórico de simulados e converte metas fracionárias antigas', async () => {
  const values = storage()
  const result = { date: '23/11/2026', year: '2023', overall: 750, total: 10, correctCount: 8,
    method: 'performance-v2', disciplines: ['matematica'] }
  await importStudyData(file(backup({ progress: { goal: 1.5, days: {} }, examHistory: [result] })))
  assert.deepEqual(JSON.parse(values.get('enem_history')), [result])
  assert.equal(JSON.parse(values.get(keys[0])).goal, 2)
  await importStudyData(file(backup()))
  assert.deepEqual(JSON.parse(values.get('enem_history')), [result])
})

test('exporta e restaura cartões ainda não revisados', async () => {
  storage({ [flashcardsKey]: JSON.stringify([card]) })
  const originalDocument = globalThis.document
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL
  let blob
  globalThis.document = {
    createElement: () => ({ click() {}, remove() {} }),
    body: { appendChild() {} }
  }
  URL.createObjectURL = (value) => { blob = value; return 'blob:test' }
  URL.revokeObjectURL = () => {}
  try {
    exportStudyData()
    const data = JSON.parse(await blob.text())
    assert.deepEqual(data.flashcards, [card])
    const values = storage()
    await importStudyData(file(data))
    assert.deepEqual(JSON.parse(values.get(flashcardsKey)), [card])
  } finally {
    globalThis.document = originalDocument
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  }
})

test('backup antigo preserva cartões existentes', async () => {
  const values = storage({ [flashcardsKey]: JSON.stringify([card]) })
  await importStudyData(file(backup()))
  assert.deepEqual(JSON.parse(values.get(flashcardsKey)), [card])
})

test('aceita uma questão de simulado cujo enunciado está em imagem', async () => {
  const values = storage()
  const imageQuestion = { id: 'sim-1', source: 'simulado', year: 2025, q: '', files: ['https://example.com/questao.png'], altFiles: [null, null], opts: ['A', 'B'], correct: 0 }
  await importStudyData(file(backup({ favorites: [imageQuestion] })))
  assert.equal(JSON.parse(values.get(keys[2]))[0].files[0], imageQuestion.files[0])
})

test('recusa arquivo grande ou de outro tipo antes da leitura', async () => {
  const values = storage()
  let read = false
  const oversized = { name: 'dados.json', type: 'application/json', size: 10 * 1024 * 1024 + 1, text: async () => { read = true; return '{}' } }
  await assert.rejects(importStudyData(oversized), /10 MB/)
  await assert.rejects(importStudyData(new File(['{}'], 'dados.txt', { type: 'text/plain' })), /JSON/)
  assert.equal(read, false)
  assert.equal(values.size, 0)
})

test('recusa dados incompletos, datas inválidas e texto excessivo sem gravar parcialmente', async () => {
  const values = storage({ [keys[0]]: 'original' })
  const badCases = [
    backup({ favorites: undefined }),
    backup({ progress: { goal: 10, days: { '2026-02-30': 1 } } }),
    backup({ events: [{ at: NaN, subject: 'Matemática', correct: true, source: 'prática', durationMs: 0 }] }),
    backup({ events: [{ at: 1000, subject: '__proto__', correct: true, source: 'prática', durationMs: 0 }] }),
    backup({ events: [{ at: 1000, subject: 'toString', correct: true, source: 'prática', durationMs: 0 }] }),
    backup({ favorites: [{ id: 'quiz-1', source: 'quiz', q: 'x'.repeat(10001), opts: ['a', 'b'], correct: 0 }] }),
    backup({ favorites: [{ id: 'quiz-1', source: 'quiz', q: 'Questão', opts: ['a', 'b'], correct: 2 }] }),
    backup({ spaced: [{ ...backup().spaced[0], nextReview: 'amanhã' }] }),
    backup({ spaced: Array.from({ length: 301 }, () => backup().spaced[0]) }),
    backup({ flashcards: [{ ...card, front: '' }] }),
    backup({ flashcards: Array.from({ length: 201 }, () => card) })
  ]
  for (const data of badCases) await assert.rejects(importStudyData(file(data)))
  assert.deepEqual([...values.entries()], [[keys[0], 'original']])
})

test('preserva os dados anteriores se a gravação falhar', async () => {
  const allKeys = [...keys, flashcardsKey]
  const values = storage(Object.fromEntries(allKeys.map((key) => [key, `old:${key}`])))
  const originalSetItem = globalThis.localStorage.setItem
  let failed = false
  globalThis.localStorage.setItem = (key, value) => {
    if (key === flashcardsKey && !failed) { failed = true; throw new Error('quota') }
    originalSetItem(key, value)
  }
  await assert.rejects(importStudyData(file(backup({ flashcards: [card] }))), /salvar/)
  assert.deepEqual([...values.entries()], allKeys.map((key) => [key, `old:${key}`]))
})

test('um backup restaura fila com mais de 300 itens e gabaritos de tentativas compatíveis', async () => {
  const values = storage()
  const base = backup()
  const legacy = { date: '30/11/2026', year: '2026', overall: 750, correctCount: 1, total: 1, disciplines: ['matematica'] }
  const question = { ...base.favorites[0], id: '2026-137', source: 'simulado', area: 'Matemática', userAnswer: 0, answerKeyUrl: 'https://download.inep.gov.br/gabarito.pdf' }
  const complete = { ...legacy, id: 'run', questions: [question] }
  const spaced = Array.from({ length: 301 }, (_, index) => ({ ...base.spaced[0], id: 'review-' + index, lastResult: false }))
  await importStudyData(file(backup({ spaced, examHistory: [complete, legacy] })))
  assert.equal(JSON.parse(values.get('studyhub_sr')).length, 301)
  const [reopened, summary] = JSON.parse(values.get('enem_history'))
  assert.equal(reopened.questions[0].userAnswer, 0)
  assert.equal(reopened.questions[0].answerKeyUrl, question.answerKeyUrl)
  assert.equal(summary.questions, undefined)
})

test('mostra a prévia sem gravar e preserva campos de questões com imagens', async () => {
  const olderGoal = { goal: 30, days: {}, flashcardDays: { '2026-11-23': 1 } }
  const values = storage({ [keys[0]]: JSON.stringify(olderGoal), [flashcardsKey]: JSON.stringify([card]) })
  const question = { ...backup().favorites[0], sourceUrl: 'https://www.gov.br/inep', questionNumber: 4,
    fileAlts: ['Descrição da ilustração'], altFileAlts: [null, 'Descrição da alternativa'], adapted: true, language: null }
  const prepared = await prepareStudyImport(file(backup({ favorites: [question] })))
  assert.equal(JSON.parse(values.get(keys[0])).goal, 30)
  assert.equal(values.get(keys[2]), undefined)
  assert.deepEqual(prepared.sections.find(({ label }) => label === 'Flashcards'), { label: 'Flashcards', current: 1, incoming: null })
  assert.equal(prepared.apply(), true)
  assert.deepEqual(JSON.parse(values.get(keys[2])), [question])
  assert.deepEqual(JSON.parse(values.get(keys[0])).flashcardDays, olderGoal.flashcardDays)
})

test('não substitui dados atualizados depois da prévia', async () => {
  const values = storage()
  const prepared = await prepareStudyImport(file(backup()))
  values.set(keys[0], JSON.stringify({ goal: 31, days: {} }))
  assert.throws(() => prepared.apply(), /mudaram desde a prévia/)
  assert.equal(JSON.parse(values.get(keys[0])).goal, 31)
  assert.equal(values.get(keys[2]), undefined)
})
