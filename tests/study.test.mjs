import test from 'node:test'
import assert from 'node:assert/strict'
import { getAll, recordResult } from '../src/lib/spaced.js'
import { getDashboard, getStreak, recordAnswer, recordFlashcardReview, recordStudy, todayCount, todayFlashcardCount } from '../src/lib/progress.js'

const memory = new Map()
globalThis.localStorage = { getItem: (key) => memory.get(key) || null, setItem: (key, value) => memory.set(key, value) }

test('a revisão usa intervalos diferentes para as avaliações', () => {
  recordResult({ id: 'card-1', source: 'flashcard' }, false, 'again')
  const again = getAll().find((item) => item.id === 'card-1')
  recordResult({ id: 'card-2', source: 'flashcard' }, true, 'easy')
  const easy = getAll().find((item) => item.id === 'card-2')
  assert.equal(again.interval, 1)
  assert.ok(easy.interval > again.interval)
})

test('o painel agrupa respostas por matéria', () => {
  recordAnswer({ subject: 'Matemática', correct: true, durationMs: 60000 })
  recordAnswer({ subject: 'Matemática', correct: false, durationMs: 60000 })
  recordAnswer({ subject: 'História', correct: true })
  const dashboard = getDashboard()
  assert.equal(dashboard.total, 3)
  assert.equal(dashboard.rate, 67)
  assert.equal(dashboard.bySubject.find((item) => item.subject === 'Matemática').rate, 50)
})

test('revisões de flashcards entram na sequência e têm um contador separado da meta', () => {
  const reviewed = recordFlashcardReview()
  assert.equal(todayCount(reviewed), 0)
  assert.equal(todayFlashcardCount(reviewed), 1)
  assert.equal(getStreak(reviewed), 1)
  const answered = recordStudy(3)
  assert.equal(todayCount(answered), 3)
  assert.equal(todayFlashcardCount(answered), 1)
})

test('uma fila grande de acertos futuros não apaga flashcards, erros ou questões vencidas', () => {
  memory.set('studyhub_sr', JSON.stringify([{ id: 'due', source: 'quiz', nextReview: Date.now() - 1, lastResult: true }]))
  recordResult({ id: 'flashcard', source: 'flashcard' }, true)
  recordResult({ id: 'missed', source: 'simulado' }, false)
  for (let index = 0; index < 305; index++) {
    recordResult({ id: 'passed-' + index, source: 'simulado' }, true)
  }
  const ids = getAll().map((item) => item.id)
  assert.equal(ids.length, 303)
  for (const id of ['due', 'flashcard', 'missed']) assert.ok(ids.includes(id))
  assert.equal(ids.includes('passed-0'), false)
})
