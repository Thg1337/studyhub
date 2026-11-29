import { restoreQuizDraft, validateQuestion } from './quizValidation.js'
import { getAll, getDue } from './spaced.js'

export const DRAFT_KEY = 'studyhub_quiz_draft'

export function readQuizDraft() {
  try {
    return restoreQuizDraft(JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'))
  } catch {
    return null
  }
}

export const reviewQuestions = () => getDue().filter(validateQuestion)
export const missedQuestions = () => getAll().filter((item) => item?.lastResult === false && validateQuestion(item))
