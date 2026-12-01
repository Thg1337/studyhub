import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clearQuizDraft, DRAFT_KEY, readQuizDraft, readQuizDrafts, saveQuizDraft } from '../src/lib/studyDraft.js'

const draftFor = (sessionId, reviewing = false) => ({
  sessionId, reviewing, current: 0, answers: {}, revealed: {},
  questions: [{ id: 1, q: 'Qual palavra está no singular?', opts: ['escola', 'livros', 'salas', 'carros', 'portas'], correct: 0 }]
})

function mockStorage(t, entries = {}) {
  const previous = globalThis.localStorage
  const values = new Map(Object.entries(entries))
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key)
  }
  t.after(() => {
    if (previous === undefined) delete globalThis.localStorage
    else globalThis.localStorage = previous
  })
}

test('mantém o rascunho antigo no tipo original enquanto o outro é salvo', (t) => {
  const review = draftFor('rev-antiga', true)
  const practice = draftFor('treino-novo')
  mockStorage(t, { [DRAFT_KEY]: JSON.stringify(review) })
  assert.deepEqual(readQuizDrafts(), { practice: null, review })
  assert.equal(saveQuizDraft(practice), true)
  assert.deepEqual(readQuizDrafts(), { practice, review })
  assert.deepEqual(readQuizDraft(), practice)
  assert.equal(saveQuizDraft(review), true)
  assert.equal(localStorage.getItem(DRAFT_KEY), null)
  assert.deepEqual(readQuizDrafts(), { practice, review })
})

test('concluir uma sessão mantém a outra e protege um rascunho mais recente', (t) => {
  mockStorage(t)
  const review = draftFor('rev-salva', true)
  const practice = draftFor('treino-salvo')
  saveQuizDraft(review)
  saveQuizDraft(practice)
  clearQuizDraft('practice', 'treino-que-já-havia-sido-substituído')
  assert.deepEqual(readQuizDrafts(), { practice, review })
  clearQuizDraft('review', 'rev-salva')
  assert.deepEqual(readQuizDrafts(), { practice, review: null })
})

test('falhar ao gravar preserva um rascunho anterior', (t) => {
  const practice = draftFor('treino-antigo')
  mockStorage(t, { [DRAFT_KEY]: JSON.stringify(practice) })
  localStorage.setItem = () => { throw new Error('Armazenamento sem espaço') }
  assert.equal(saveQuizDraft(draftFor('treino-novo')), false)
  assert.deepEqual(readQuizDrafts(), { practice, review: null })
})
