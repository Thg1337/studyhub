import test from 'node:test'
import assert from 'node:assert/strict'
import { dominantStudySubject, normalizeStudySubject } from '../src/lib/subjectIdentity.js'

test('normaliza matérias retornadas pela geração antes de exibir o cabeçalho', () => {
  assert.equal(normalizeStudySubject(' historia '), 'História')
  assert.equal(normalizeStudySubject('FISICA'), 'Física')
  assert.equal(normalizeStudySubject('Ciências humanas'), null)
})

test('usa a matéria predominante das questões verificadas', () => {
  assert.equal(dominantStudySubject([
    { subject: 'historia' },
    { subject: 'História' },
    { subject: 'Geografia' },
    { subject: 'Humanas' }
  ]), 'História')
  assert.equal(dominantStudySubject([{ subject: 'Humanas' }]), null)
})
