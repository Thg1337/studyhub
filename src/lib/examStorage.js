const DRAFT_KEY = 'studyhub_exam_draft'
const TIMER_KEY = 'studyhub_exam_timer'
export const EXAM_HISTORY_KEY = 'enem_history'

export function readExamHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(EXAM_HISTORY_KEY) || '[]')
    return Array.isArray(history) ? history.filter((item) => item && Array.isArray(item.disciplines)).slice(0, 20) : []
  } catch { return [] }
}

export function readExamDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null')
    if (draft?.version !== 1 || !Array.isArray(draft.questions) || !draft.questions.length ||
        !Number.isInteger(draft.current) || !draft.questions[draft.current] ||
        !draft.answers || !Array.isArray(draft.yearsUsed) || !Array.isArray(draft.selectedDisciplines)) return null
    const savedTimer = JSON.parse(sessionStorage.getItem(TIMER_KEY) || 'null')
    const previousSeconds = savedTimer ?? draft.timeLeft
    const legacyTimes = typeof previousSeconds === 'number'
      ? { [draft.questions[draft.current].id]: previousSeconds }
      : previousSeconds
    const millisecondsByQuestion = Object.fromEntries(draft.questions.flatMap(({ id }) => {
      const value = savedTimer?.milliseconds ? savedTimer.milliseconds[id] : legacyTimes?.[id] * 1000
      return Number.isInteger(value) && value >= 0 ? [[id, value]] : []
    }))
    return { ...draft, millisecondsByQuestion }
  } catch { return null }
}

export function saveExamDraft(draft) {
  try {
    if (draft) sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 1, ...draft }))
    else {
      sessionStorage.removeItem(DRAFT_KEY)
      sessionStorage.removeItem(TIMER_KEY)
    }
  } catch { /* browsers may disable session storage */ }
}

export function saveExamTimer(milliseconds) {
  try { sessionStorage.setItem(TIMER_KEY, JSON.stringify({ milliseconds })) } catch { /* storage unavailable */ }
}

export function migrateExamReviewIds(questions) {
  const candidateByLegacyId = new Map(questions.filter((item) => item.language).map((item) => [
    `sim-${item.year}-${item.questionNumber}`, item
  ]))
  if (!candidateByLegacyId.size) return
  for (const key of ['studyhub_favorites', 'studyhub_sr']) {
    try {
      const items = JSON.parse(localStorage.getItem(key) || '[]')
      if (!Array.isArray(items)) continue
      const existing = new Set(items.map((item) => item?.id))
      let changed = false
      for (const item of items) {
        const candidate = candidateByLegacyId.get(item?.id)
        if (!candidate || !Array.isArray(item.opts) ||
            !candidate.opts.every((option, index) => option === item.opts[index]?.trim()) ||
            existing.has(`sim-${candidate.id}`)) continue
        item.id = `sim-${candidate.id}`
        item.language = candidate.language
        changed = true
      }
      if (changed) localStorage.setItem(key, JSON.stringify(items))
    } catch { /* preserva os registros originais se o navegador não puder atualizar */ }
  }
}

export function stripRenderedExamImages(text, files) {
  const rendered = new Set(files || [])
  return String(text || '').replace(/!\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\s*\)/g,
    (_markup, alt, enclosed, url) => rendered.has(enclosed || url) ? '' : alt).trim()
}
