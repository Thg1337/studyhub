const KEY = 'studyhub_sr'
const DAY = 86400000
const INTERVALS = { again: 1, hard: 2, good: 5, easy: 10 }
const MAX_FUTURE_CORRECT_QUESTIONS = 300

export function getAll() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(data) ? data : []
  } catch { return [] }
}

export function getDue() {
  return getAll().filter((item) => item?.nextReview <= Date.now() && (Array.isArray(item.opts) || item.source === 'flashcard'))
}

export function getReviewInterval(id) {
  const value = getAll().find((item) => item?.id === id)?.interval
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

export function recordResult(item, correct, rating = correct ? 'good' : 'again', { priorInterval, attemptId, amend = false } = {}) {
  try {
    const list = getAll()
    const previous = list.find((entry) => entry?.id === item.id)
    if (amend && previous && Object.hasOwn(previous, 'attemptId') && previous.attemptId !== attemptId) return false
    const safeRating = Object.hasOwn(INTERVALS, rating) ? rating : (correct ? 'good' : 'again')
    const baseline = Number.isSafeInteger(priorInterval) && priorInterval >= 0 ? priorInterval : previous?.interval || 0
    const interval = safeRating === 'again' ? 1 : Math.max(INTERVALS[safeRating], Math.round(baseline * (safeRating === 'easy' ? 2.2 : safeRating === 'good' ? 1.7 : 1.25)))
    const now = Date.now()
    const updated = { ...previous, ...item, interval, rating: safeRating, nextReview: now + interval * DAY, lastResult: Boolean(correct), attemptId: attemptId || null }
    let retainedFuture = 0
    const next = [updated, ...list.filter((entry) => entry && entry.id !== item.id)].filter((entry) => {
      if (entry.source === 'flashcard' || entry.lastResult !== true || entry.nextReview <= now) return true
      return retainedFuture++ < MAX_FUTURE_CORRECT_QUESTIONS
    })
    localStorage.setItem(KEY, JSON.stringify(next))
    return true
  } catch { return false }
}

export function removeReview(id) {
  try {
    const list = getAll()
    const next = list.filter((item) => item.id !== id)
    if (next.length !== list.length) localStorage.setItem(KEY, JSON.stringify(next))
  } catch { /* armazenamento opcional */ }
}
