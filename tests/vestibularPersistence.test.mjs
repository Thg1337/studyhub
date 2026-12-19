import test from 'node:test'
import assert from 'node:assert/strict'
import { validateQuestion } from '../src/lib/quizValidation.js'
import { readQuizDrafts, saveQuizDraft, reviewQuestions, missedQuestions } from '../src/lib/studyDraft.js'
import { readExamDraft, saveExamDraft, readExamHistory, saveExamHistory, migrateExamReviewIds } from '../src/lib/examStorage.js'
import { getFavorites, toggleFavorite, updateFavoriteAnswer } from '../src/lib/favorites.js'
import { getAll, recordResult } from '../src/lib/spaced.js'
import { exportStudyData, importStudyData } from '../src/lib/dataTransfer.js'
import { buildQuestionContext, questionHasImages, questionSourceLabel } from '../src/lib/questionContext.js'
import { normalizeVestibularQuestion } from '../src/lib/vestibularBank.js'

const question = {
  id: 'vb-unicamp-unicamp-2027-10163', source: 'simulado', examSource: 'unicamp',
  institution: 'Unicamp', examId: 'unicamp-2027', sourceQuestionId: 10163,
  sharedContext: 'Leia a tabela ![Valores da pesquisa](https://thg1337.github.io/API-VESTIBULAR/assets/table.webp).',
  year: 2027, questionNumber: 12, area: 'Conhecimentos gerais', subject: 'Conhecimentos gerais',
  q: 'Qual conclusão corresponde aos dados?', opts: ['Primeira', 'Segunda', 'Terceira', 'Quarta'], correct: 3,
  files: [], altFiles: [null, 'https://thg1337.github.io/API-VESTIBULAR/assets/b.webp', null, null],
  fileAlts: [], altFileAlts: [null, 'Gráfico da alternativa B', null, null],
  sourceUrl: 'https://thg1337.github.io/API-VESTIBULAR/', legacyEnemId: '2027-12',
}

function storage(t) {
  for (const key of ['localStorage', 'sessionStorage']) {
    const previous = globalThis[key]
    const values = new Map()
    globalThis[key] = {
      getItem: (name) => values.get(name) ?? null,
      setItem: (name, value) => values.set(name, String(value)),
      removeItem: (name) => values.delete(name),
    }
    t.after(() => { if (previous === undefined) delete globalThis[key]; else globalThis[key] = previous })
  }
}

test('valida quatro e cinco alternativas, preserva fonte e contexto no tutor', () => {
  assert.equal(validateQuestion(question), true)
  assert.equal(validateQuestion({ ...question, opts: [...question.opts, 'Quinta'] }), true)
  assert.equal(validateQuestion({ ...question, opts: question.opts.slice(0, 3) }), false)
  assert.equal(validateQuestion({ ...question, correct: 4 }), false)
  assert.equal(validateQuestion({ ...question, altFiles: [], opts: ['Primeira', 'Primeira', 'Terceira', 'Quarta'] }), false)
  for (const [examSource, label] of Object.entries({ enem: 'ENEM', fuvest: 'FUVEST', unicamp: 'Unicamp', fgv: 'FGV', ufrn: 'UFRN' })) {
    assert.equal(questionSourceLabel({ ...question, examSource }), `${label} 2027 · questão 12`)
  }
  assert.equal(questionSourceLabel({ source: 'simulado', year: 2023, questionNumber: 1 }), 'ENEM 2023 · questão 1')
  assert.equal(questionSourceLabel({ source: 'quiz' }), 'Questão gerada por IA')
  assert.equal(questionSourceLabel({ source: 'simulado', institution: 'FUVEST' }), 'FUVEST')
  assert.equal(questionHasImages({ q: 'Texto', sharedContext: question.sharedContext }), true)
  const context = buildQuestionContext(question, 3)
  assert.match(context, /Unicamp 2027/)
  assert.match(context, /Valores da pesquisa/)
  assert.match(context, /Gabarito: D\) Quarta/)
  assert.doesNotMatch(context, /ENEM|https?:/)
})

test('revisão oficial respeita caixa de unidades e genética e não reaplica heurística de IA', () => {
  assert.equal(validateQuestion({ ...question, opts: ['14 Ω.', '70 mΩ.', '70 MΩ.', '14 GΩ.'] }), true)
  assert.equal(validateQuestion({ ...question, opts: ['Ee BB.', 'Ee Bb.', 'ee bb.', 'ee BB.', 'ee Bb.'] }), true)
  assert.equal(validateQuestion({ ...question, q: '', sharedContext: 'Texto comum necessário à questão.' }), true)
  const scale = {
    q: 'Uma maquete em escala 1 : 200 tem reservatório com 45 cm³. As famílias consomem 30.000 litros de água por dia. O reservatório cheio abastece por quantos dias?',
    opts: ['30', '15', '12', '6', '3'], correct: 2,
  }
  assert.equal(validateQuestion(scale), false)
  assert.equal(validateQuestion({ ...question, ...scale }), true)
})

test('retoma prática, revisão, favoritas e simulado de quatro alternativas sem perder origem', (t) => {
  storage(t)
  for (const reviewing of [false, true]) {
    const draft = {
      sessionId: `run-${reviewing}`, reviewing,
      questions: [{ ...question, id: 1 }, { ...question, id: 2, sourceQuestionId: 10164 }],
      current: 1, answers: { 1: 3 }, revealed: { 1: true },
    }
    assert.equal(saveQuizDraft(draft), true)
    assert.deepEqual(readQuizDrafts()[reviewing ? 'review' : 'practice'], draft)
  }
  toggleFavorite(question)
  updateFavoriteAnswer(question.id, 3)
  assert.deepEqual(getFavorites(), [{ ...question, userAnswer: 3 }])
  recordResult(question, false)
  assert.equal(missedQuestions()[0].examId, question.examId)
  const [review] = getAll()
  localStorage.setItem('studyhub_sr', JSON.stringify([{ ...review, nextReview: 0 }]))
  assert.deepEqual(reviewQuestions()[0], { ...review, nextReview: 0 })
  const draft = { questions: [question], answers: { [question.id]: 3 }, current: 0, yearsUsed: ['2027'], selectedDisciplines: [], millisecondsByQuestion: { [question.id]: 2500 } }
  assert.equal(saveExamDraft(draft), 'durable')
  assert.deepEqual(readExamDraft().questions, [question])
  assert.deepEqual(readExamDraft().answers, draft.answers)
  const oldFavorite = { id: 'sim-2027-12', opts: question.opts }
  localStorage.setItem('studyhub_favorites', JSON.stringify([oldFavorite]))
  migrateExamReviewIds([{ ...question, language: 'portugues' }])
  assert.deepEqual(getFavorites(), [oldFavorite])
})

test('backup exportado restaura metadata, imagens e gabarito de vestibulares e histórico ENEM antigo', async (t) => {
  storage(t)
  toggleFavorite({ ...question, userAnswer: 3 })
  recordResult(question, false)
  const legacy = { date: '18/12/2026', year: '2023', overall: 600, total: 10, disciplines: ['matematica'] }
  const result = { id: 'new-run', date: '18/12/2026', year: '2027', overall: 1000, total: 1, correctCount: 1, disciplines: ['Conhecimentos gerais'], questions: [{ ...question, userAnswer: 3 }] }
  saveExamHistory(legacy)
  saveExamHistory(result)
  const previousDocument = globalThis.document
  let blob
  globalThis.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } }
  t.after(() => { if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument })
  t.mock.method(URL, 'createObjectURL', (value) => { blob = value; return 'blob:backup' })
  t.mock.method(URL, 'revokeObjectURL', () => {})
  exportStudyData()
  const serialized = await blob.text()
  const expectedReviews = getAll()
  localStorage.removeItem('studyhub_favorites')
  localStorage.removeItem('studyhub_sr')
  localStorage.removeItem('enem_history')
  await importStudyData(new File([serialized], 'studyhub-dados.json', { type: 'application/json' }))
  assert.deepEqual(getFavorites(), [{ ...question, userAnswer: 3 }])
  assert.deepEqual(getAll(), expectedReviews)
  assert.deepEqual(readExamHistory(), [result, legacy])
  assert.equal(questionSourceLabel(getFavorites()[0]), 'Unicamp 2027 · questão 12')
})

test('backup real do adaptador preserva IDs numéricos, contexto e classificações nulas', async (t) => {
  storage(t)
  const raw = {
    id: 10163, examId: 196, number: 17, simulado: true, answerVerified: true,
    status: 'ok', questionType: 'multipla_escolha', answer: 'C', area: 'indefinida',
    statementHtml: '<p>Qual é a resposta?</p>', sharedContext: null,
    alternatives: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, text: `Opção ${letter}`, isCorrect: letter === 'C' })),
    assets: [{ url: './assets/figura.webp', alternativeLetter: null, altText: 'Diagrama' }],
  }
  const normalized = normalizeVestibularQuestion(raw, { id: 196, year: 2027, source: 'unicamp', day: 1 })
  const noDay = normalizeVestibularQuestion({ ...raw, id: 10164 }, { id: 196, year: 2027, source: 'unicamp', day: null })
  assert.equal(normalized.examId, 196)
  assert.equal(normalized.sourceQuestionId, 10163)
  assert.equal(normalized.sharedContext, null)
  assert.equal(normalized.subject, null)
  assert.equal(normalized.topic, null)
  assert.equal(normalized.discipline, 'indefinida')
  const items = [normalized, noDay]
  items.forEach((item) => { toggleFavorite(item); recordResult(item, false) })
  const result = { id: 'real-run', date: '18/12/2026', year: '2027', overall: 500, total: 2, correctCount: 1,
    disciplines: ['Não classificada'], questions: items }
  saveExamHistory(result)
  const before = { favorites: getFavorites(), spaced: getAll(), history: readExamHistory() }
  const previousDocument = globalThis.document
  let blob
  globalThis.document = { createElement: () => ({ click() {}, remove() {} }), body: { appendChild() {} } }
  t.after(() => { if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument })
  t.mock.method(URL, 'createObjectURL', (value) => { blob = value; return 'blob:real-backup' })
  t.mock.method(URL, 'revokeObjectURL', () => {})
  exportStudyData()
  localStorage.removeItem('studyhub_favorites')
  localStorage.removeItem('studyhub_sr')
  localStorage.removeItem('enem_history')
  await importStudyData(new File([await blob.text()], 'studyhub-dados.json', { type: 'application/json' }))
  assert.deepEqual(getFavorites(), before.favorites)
  assert.deepEqual(getAll(), before.spaced)
  assert.deepEqual(readExamHistory(), before.history)
  assert.equal(questionSourceLabel(getFavorites()[0]), 'Unicamp 2027 · questão 17')
})
