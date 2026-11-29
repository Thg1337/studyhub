const KEY = 'studyhub_daily_progress'
const EVENTS_KEY = 'studyhub_study_events'
export const normalizeDailyGoal = (goal) => Math.max(1, Math.min(200, Math.round(Number(goal) || 10)))
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export function getProgress() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}')
    return {
      goal: normalizeDailyGoal(value.goal),
      days: value.days || {},
      ...(value.flashcardDays ? { flashcardDays: value.flashcardDays } : {})
    }
  } catch { return { goal: 10, days: {} } }
}

export function setDailyGoal(goal) {
  const progress = getProgress()
  progress.goal = normalizeDailyGoal(goal)
  try { localStorage.setItem(KEY, JSON.stringify(progress)) } catch { /* progresso local indisponível */ }
  return progress
}

export function recordStudy(count = 1) {
  return recordActivity('days', count)
}

export function recordFlashcardReview() {
  return recordActivity('flashcardDays', 1)
}

function recordActivity(field, count) {
  const progress = getProgress()
  const today = dateKey(new Date())
  if (!Number.isSafeInteger(count) || count <= 0) return progress
  const entries = { ...progress[field], [today]: (progress[field]?.[today] || 0) + count }
  progress[field] = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)).slice(-365))
  try { localStorage.setItem(KEY, JSON.stringify(progress)) } catch { /* progresso local indisponível */ }
  return progress
}

export function recordAnswer({ subject = 'Outras matérias', correct, source = 'prática', durationMs = 0 }) {
  try {
    const events = getStudyEvents()
    events.push({ at: Date.now(), subject, correct: Boolean(correct), source, durationMs: Math.min(7 * 86400000, Math.max(0, Number(durationMs) || 0)) })
    localStorage.setItem(EVENTS_KEY, JSON.stringify(events.slice(-3000)))
  } catch { /* indicadores locais são opcionais */ }
}

export function getStudyEvents() {
  try {
    const value = JSON.parse(localStorage.getItem(EVENTS_KEY) || '[]')
    return Array.isArray(value) ? value : []
  } catch { return [] }
}

export function getStreak(progress = getProgress()) {
  const day = new Date()
  const studied = () => {
    const key = dateKey(day)
    return progress.days[key] > 0 || progress.flashcardDays?.[key] > 0
  }
  if (!studied()) day.setDate(day.getDate() - 1)
  let streak = 0
  while (studied()) {
    streak++
    day.setDate(day.getDate() - 1)
  }
  return streak
}

export function todayCount(progress = getProgress()) {
  return progress.days[dateKey(new Date())] || 0
}

export function todayFlashcardCount(progress = getProgress()) {
  return progress.flashcardDays?.[dateKey(new Date())] || 0
}

export function getDashboard() {
  const events = getStudyEvents()
  const total = events.length
  const correct = events.filter((event) => event.correct).length
  const subjects = new Map()
  const countsByDate = new Map()
  for (const event of events) {
    const item = subjects.get(event.subject) || { subject: event.subject, total: 0, correct: 0, durationMs: 0 }
    item.total++
    item.correct += Number(event.correct)
    item.durationMs += event.durationMs
    subjects.set(event.subject, item)
    const key = dateKey(new Date(event.at))
    countsByDate.set(key, (countsByDate.get(key) || 0) + 1)
  }
  const bySubject = Array.from(subjects.values(), (item) => ({ ...item, rate: Math.round(item.correct / item.total * 100) }))
  const today = new Date()
  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (6 - index))
    const key = dateKey(date)
    return { key, label: date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''), count: countsByDate.get(key) || 0 }
  })
  return { total, correct, rate: total ? Math.round(correct / total * 100) : 0, durationMs: events.reduce((sum, event) => sum + event.durationMs, 0), bySubject, week }
}
