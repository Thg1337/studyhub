import { getProgress, getStudyEvents, normalizeDailyGoal } from './progress.js'
import { EXAM_HISTORY_KEY, readExamHistory } from './examStorage.js'
import { getFavorites } from './favorites.js'
import { FLASHCARD_KEY, MAX_CARD_BACK, MAX_CARD_FRONT, MAX_FLASHCARDS, readFlashcards } from './flashcards.js'
import { getAll as getSpaced } from './spaced.js'

const STORAGE_KEYS = {
  progress: 'studyhub_daily_progress',
  events: 'studyhub_study_events',
  favorites: 'studyhub_favorites',
  spaced: 'studyhub_sr',
  flashcards: FLASHCARD_KEY,
  examHistory: EXAM_HISTORY_KEY
}

function getCurrentStudyData() {
  return {
    progress: getProgress(),
    events: getStudyEvents(),
    favorites: getFavorites(),
    spaced: getSpaced(),
    flashcards: readFlashcards(),
    examHistory: readExamHistory()
  }
}

export function exportStudyData() {
  const data = getCurrentStudyData()
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
    progress: { flashcardDays: {}, ...data.progress }
  }
  const serialized = JSON.stringify(payload)
  const blob = new Blob([serialized], { type: 'application/json' })
  if (blob.size > MAX_IMPORT_BYTES) throw new Error(`Os dados excedem o limite de ${MAX_BACKUP_MB} MB do backup.`)
  normalizeImport(JSON.parse(serialized))
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `studyhub-dados-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

const MAX_BACKUP_MB = 10
const MAX_IMPORT_BYTES = MAX_BACKUP_MB * 1024 * 1024
const MAX_DATE = 8.64e15

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function validTimestamp(value) {
  return Number.isSafeInteger(value) && value >= 0 && value < MAX_DATE
}

function text(value, max, required = false) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error('Texto inválido no arquivo.')
  return value
}

function optionalText(item, key, max, output) {
  if (item[key] !== undefined) output[key] = text(item[key], max)
}

function optionalNullableText(item, key, max, output) {
  if (item[key] !== undefined) output[key] = item[key] === null ? null : text(item[key], max)
}

function optionalIdentifier(item, key, output) {
  if (item[key] === undefined) return
  output[key] = Number.isSafeInteger(item[key]) && item[key] >= 0 ? item[key] : text(item[key], 200, true)
}

function optionalListOfText(item, key, output, maxLength = 2048) {
  if (item[key] === undefined) return
  if (!Array.isArray(item[key]) || item[key].length > 20) throw new Error('Imagens inválidas no arquivo.')
  output[key] = item[key].map((value) => value === null ? null : text(value, maxLength))
}

function optionalHttpsLink(item, key, output) {
  if (item[key] === undefined) return
  const url = new URL(text(item[key], 2048, true))
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Link de origem inválido no arquivo.')
  output[key] = item[key]
}

function normalizeQuestion(item, scheduled = false) {
  if (!isObject(item)) throw new Error('Questão inválida no arquivo.')
  const source = text(item.source, 20, true)
  if (!['quiz', 'simulado', 'flashcard'].includes(source) || (!scheduled && source === 'flashcard')) {
    throw new Error('Origem de questão inválida no arquivo.')
  }
  const result = { id: text(item.id, 200, true), source }
  optionalNullableText(item, 'topic', 4000, result)
  if (source === 'flashcard') {
    result.front = text(item.front, MAX_CARD_FRONT, true)
    result.back = text(item.back, MAX_CARD_BACK, true)
  } else {
    result.q = text(item.q, 10000)
    if (!Array.isArray(item.opts) || item.opts.length < 2 || item.opts.length > 8) throw new Error('Alternativas inválidas no arquivo.')
    result.opts = item.opts.map((option) => text(option, 4000, true))
    if (!Number.isInteger(item.correct) || item.correct < 0 || item.correct >= result.opts.length) throw new Error('Gabarito inválido no arquivo.')
    result.correct = item.correct
    optionalNullableText(item, 'subject', 120, result)
    optionalText(item, 'area', 120, result)
    optionalNullableText(item, 'discipline', 80, result)
    optionalText(item, 'explain', 10000, result)
    optionalText(item, 'examSource', 80, result)
    optionalText(item, 'institution', 200, result)
    optionalIdentifier(item, 'examId', result)
    optionalText(item, 'legacyEnemId', 200, result)
    optionalNullableText(item, 'sharedContext', 20000, result)
    optionalIdentifier(item, 'sourceQuestionId', result)
    if (item.day !== undefined) {
      if (item.day !== null && (!Number.isSafeInteger(item.day) || item.day < 1)) throw new Error('Dia de prova inválido no arquivo.')
      result.day = item.day
    }
    optionalListOfText(item, 'files', result)
    optionalListOfText(item, 'altFiles', result)
    optionalListOfText(item, 'fileAlts', result, 4000)
    optionalListOfText(item, 'altFileAlts', result, 4000)
    optionalHttpsLink(item, 'sourceUrl', result)
    optionalHttpsLink(item, 'answerKeyUrl', result)
    if (item.questionNumber !== undefined) {
      if (!Number.isInteger(item.questionNumber) || item.questionNumber < 1 || item.questionNumber > 1000) throw new Error('Número da questão inválido no arquivo.')
      result.questionNumber = item.questionNumber
    }
    if (item.adapted !== undefined) {
      if (typeof item.adapted !== 'boolean') throw new Error('Origem de questão inválida no arquivo.')
      result.adapted = item.adapted
    }
    if (item.language !== undefined) {
      result.language = item.language === null ? null : text(item.language, 60, true)
    }
    if (!result.q.trim() && !result.sharedContext?.trim() && ![...(result.files || []), ...(result.altFiles || [])].some(Boolean)) {
      throw new Error('Questão sem conteúdo no arquivo.')
    }
    if (item.userAnswer !== undefined) {
      if (!Number.isInteger(item.userAnswer) || item.userAnswer < 0 || item.userAnswer >= result.opts.length) throw new Error('Resposta inválida no arquivo.')
      result.userAnswer = item.userAnswer
    }
    if (item.year !== undefined) {
      if (!Number.isInteger(item.year) || item.year < 1900 || item.year > 2100) throw new Error('Ano inválido no arquivo.')
      result.year = item.year
    }
  }
  if (scheduled) {
    if (!Number.isSafeInteger(item.interval) || item.interval < 1 ||
      !['again', 'hard', 'good', 'easy'].includes(item.rating) || !validTimestamp(item.nextReview) || typeof item.lastResult !== 'boolean') {
      throw new Error('Revisão inválida no arquivo.')
    }
    Object.assign(result, { interval: item.interval, rating: item.rating, nextReview: item.nextReview, lastResult: item.lastResult })
    if (item.attemptId !== undefined) result.attemptId = item.attemptId === null ? null : text(item.attemptId, 200, true)
  }
  return result
}

function normalizeFlashcard(item) {
  if (!isObject(item)) throw new Error('Flashcard inválido no arquivo.')
  return {
    id: text(item.id, 200, true),
    topic: text(item.topic, 4000, true),
    front: text(item.front, MAX_CARD_FRONT, true),
    back: text(item.back, MAX_CARD_BACK, true)
  }
}

function normalizeExamHistory(item) {
  if (!isObject(item) || !Number.isFinite(item.overall) || item.overall < 0 || item.overall > 1000 ||
      !Number.isInteger(item.total) || item.total < 1 || item.total > 3000 ||
      !Array.isArray(item.disciplines) || item.disciplines.length > 4) throw new Error('Histórico de simulado inválido.')
  const result = {
    date: text(item.date, 80, true),
    year: text(typeof item.year === 'number' ? String(item.year) : item.year, 200),
    overall: item.overall,
    total: item.total,
    disciplines: item.disciplines.map((name) => text(name, 120, true))
  }
  optionalText(item, 'method', 40, result)
  optionalText(item, 'id', 200, result)
  if (item.correctCount !== undefined) {
    if (!Number.isInteger(item.correctCount) || item.correctCount < 0 || item.correctCount > item.total) throw new Error('Contagem de acertos inválida.')
    result.correctCount = item.correctCount
  }
  if (item.questions !== undefined) {
    if (!Array.isArray(item.questions) || item.questions.length !== item.total) throw new Error('Gabarito de simulado inválido.')
    result.questions = item.questions.map((question) => {
      const normalized = normalizeQuestion(question)
      if (normalized.source !== 'simulado' || !normalized.area) throw new Error('Questão de simulado inválida.')
      return normalized
    })
    if (new Set(result.questions.map((question) => question.id)).size !== result.questions.length) {
      throw new Error('Questões repetidas no gabarito do simulado.')
    }
  }
  return result
}

function normalizeImport(data) {
  if (!isObject(data) || data.version !== 1 || typeof data.exportedAt !== 'string' ||
    Number.isNaN(Date.parse(data.exportedAt)) || new Date(data.exportedAt).toISOString() !== data.exportedAt ||
    !isObject(data.progress) || !isObject(data.progress.days) ||
    (data.progress.flashcardDays !== undefined && !isObject(data.progress.flashcardDays)) ||
    !Array.isArray(data.events) || !Array.isArray(data.favorites) || !Array.isArray(data.spaced) ||
    (data.flashcards !== undefined && !Array.isArray(data.flashcards)) ||
    (data.examHistory !== undefined && !Array.isArray(data.examHistory))) {
    throw new Error('Arquivo inválido ou versão não suportada.')
  }
  const { goal, days, flashcardDays } = data.progress
  const dayEntries = Object.entries(days)
  const flashcardEntries = Object.entries(flashcardDays || {})
  if (!Number.isFinite(goal) || goal < 1 || goal > 200 || dayEntries.length > 365 ||
    flashcardEntries.length > 365 ||
    data.events.length > 3000 || data.favorites.length > 100 ||
    (data.flashcards?.length || 0) > MAX_FLASHCARDS || (data.examHistory?.length || 0) > 20) {
    throw new Error('Dados acima do limite permitido.')
  }
  const normalizeDays = (entries) => Object.fromEntries(entries.map(([date, count]) => {
    if (!validDate(date) || !Number.isSafeInteger(count) || count < 0) throw new Error('Data ou contagem inválida no arquivo.')
    return [date, count]
  }))
  const events = data.events.map((event) => {
    if (!isObject(event) || !validTimestamp(event.at) || typeof event.correct !== 'boolean' ||
      !Number.isFinite(event.durationMs) || event.durationMs < 0 || event.durationMs > 7 * 86400000) {
      throw new Error('Evento inválido no arquivo.')
    }
    const subject = text(event.subject, 120, true)
    if (subject in Object.prototype || subject === 'prototype') throw new Error('Matéria inválida no arquivo.')
    return { at: event.at, subject, correct: event.correct, source: text(event.source, 60, true), durationMs: event.durationMs }
  })
  const spaced = data.spaced.map((item) => normalizeQuestion(item, true))
  if (new Set(spaced.map((item) => item.id)).size !== spaced.length) throw new Error('Itens repetidos na fila de revisão.')
  return {
    progress: {
      goal: normalizeDailyGoal(goal),
      days: normalizeDays(dayEntries),
      ...(flashcardDays === undefined ? {} : { flashcardDays: normalizeDays(flashcardEntries) })
    },
    events,
    favorites: data.favorites.map((item) => normalizeQuestion(item)),
    spaced,
    ...(data.flashcards === undefined ? {} : { flashcards: data.flashcards.map(normalizeFlashcard) }),
    ...(data.examHistory === undefined ? {} : { examHistory: data.examHistory.map(normalizeExamHistory) })
  }
}

export async function prepareStudyImport(file) {
  if (!file || typeof file.name !== 'string' || !file.name.toLowerCase().endsWith('.json') ||
    !Number.isSafeInteger(file.size) || file.size < 1 || file.size > MAX_IMPORT_BYTES ||
    !['', 'application/json', 'text/json', 'text/plain'].includes(file.type) || typeof file.text !== 'function') {
    throw new Error(`Selecione um arquivo JSON de até ${MAX_BACKUP_MB} MB.`)
  }
  let data
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('Arquivo JSON inválido ou ilegível.')
  }
  const normalized = normalizeImport(data)
  const snapshot = Object.entries(STORAGE_KEYS).filter(([name]) => normalized[name] !== undefined)
    .map(([, key]) => [key, localStorage.getItem(key)])
  const current = getCurrentStudyData()
  const sections = [
    { label: 'Meta diária de questões', current: current.progress.goal, incoming: normalized.progress.goal },
    { label: 'Dias com questões registradas', current: Object.keys(current.progress.days).length, incoming: Object.keys(normalized.progress.days).length },
    { label: 'Dias com flashcards revisados', current: Object.keys(current.progress.flashcardDays || {}).length,
      incoming: normalized.progress.flashcardDays === undefined ? null : Object.keys(normalized.progress.flashcardDays).length },
    ...[
      ['events', 'Respostas registradas'],
      ['favorites', 'Favoritas'],
      ['spaced', 'Itens na fila de revisão'],
      ['flashcards', 'Flashcards'],
      ['examHistory', 'Simulados no histórico']
    ].map(([name, label]) => ({ label, current: current[name].length, incoming: normalized[name]?.length ?? null }))
  ]
  return {
    exportedAt: data.exportedAt,
    sections,
    apply() {
      if (snapshot.some(([key, value]) => localStorage.getItem(key) !== value)) {
        throw new Error('Os dados locais mudaram desde a prévia. Selecione o arquivo novamente.')
      }
      if (normalized.progress.flashcardDays === undefined) {
        const { flashcardDays } = getProgress()
        if (flashcardDays !== undefined) {
          return saveStudyImport({ ...normalized, progress: { ...normalized.progress, flashcardDays } })
        }
      }
      return saveStudyImport(normalized)
    }
  }
}

function saveStudyImport(normalized) {
  const entries = Object.entries(STORAGE_KEYS)
    .filter(([name]) => normalized[name] !== undefined)
    .map(([name, key]) => [key, JSON.stringify(normalized[name])])
  const previous = []
  try {
    for (const [key, value] of entries) {
      const original = localStorage.getItem(key)
      localStorage.setItem(key, value)
      previous.push([key, original])
    }
  } catch {
    for (const [key, value] of previous.reverse()) {
      try {
        if (value === null) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
      } catch { /* restauração possível, sem ocultar o erro */ }
    }
    throw new Error('Não foi possível salvar os dados neste navegador.')
  }
  return true
}

export async function importStudyData(file) {
  const prepared = await prepareStudyImport(file)
  return prepared.apply()
}
