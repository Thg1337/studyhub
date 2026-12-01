import { restoreQuizDraft, validateQuestion } from './quizValidation.js'
import { getAll, getDue } from './spaced.js'

export const DRAFT_KEY = 'studyhub_quiz_draft'
const DRAFT_KEYS = {
  practice: 'studyhub_quiz_practice_draft',
  review: 'studyhub_quiz_review_draft'
}

export const quizDraftKind = (draft) => draft.reviewing ? 'review' : 'practice'

function readDraft(key) {
  try {
    return restoreQuizDraft(JSON.parse(localStorage.getItem(key) || 'null'))
  } catch {
    return null
  }
}

export function readQuizDrafts() {
  const practice = readDraft(DRAFT_KEYS.practice)
  const review = readDraft(DRAFT_KEYS.review)
  const legacy = practice && review ? null : readDraft(DRAFT_KEY)
  return {
    practice: practice || (legacy && !legacy.reviewing ? legacy : null),
    review: review || (legacy?.reviewing ? legacy : null)
  }
}

export function readQuizDraft() {
  const { practice, review } = readQuizDrafts()
  return practice || review
}

export function saveQuizDraft(draft) {
  const kind = quizDraftKind(draft)
  try {
    localStorage.setItem(DRAFT_KEYS[kind], JSON.stringify(draft))
  } catch {
    return false
  }

  const legacy = readDraft(DRAFT_KEY)
  if (legacy && quizDraftKind(legacy) === kind) {
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* a cópia principal já foi salva */ }
  }
  return true
}

export function clearQuizDraft(kind, sessionId) {
  for (const key of [DRAFT_KEYS[kind], DRAFT_KEY]) {
    const draft = readDraft(key)
    if (draft && quizDraftKind(draft) === kind && (!draft.sessionId || draft.sessionId === sessionId)) {
      try { localStorage.removeItem(key) } catch { /* o resultado ainda pode ser exibido */ }
    }
  }
}

export const reviewQuestions = () => getDue().filter(validateQuestion)
export const missedQuestions = () => getAll().filter((item) => item?.lastResult === false && validateQuestion(item))
