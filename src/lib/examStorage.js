const LEGACY_DRAFT_KEY = 'studyhub_exam_draft'
const LEGACY_TIMER_KEY = 'studyhub_exam_timer'
export const EXAM_DRAFT_KEY = 'studyhub_exam_draft_v2'
const TIMER_KEY = 'studyhub_exam_timer_v2'
const ACTIVE_KEY = 'studyhub_active_exam'
export const EXAM_HISTORY_KEY = 'enem_history'
const MAX_HISTORY_CHARS = 1_400_000
const pageOwner = globalThis.crypto.randomUUID()

function readValue(storage, key) {
  try { return JSON.parse(globalThis[storage].getItem(key) || 'null') } catch { return null }
}

export function readExamHistory() {
  const history = readValue('localStorage', EXAM_HISTORY_KEY)
  return Array.isArray(history) ? history.filter((item) => item && Array.isArray(item.disciplines)).slice(0, 20) : []
}

export function saveExamHistory(entry) {
  const history = [entry, ...readExamHistory().filter((item) => !entry.id || item.id !== entry.id)].slice(0, 20)
  while (true) {
    try {
      const serialized = JSON.stringify(history)
      if (serialized.length <= MAX_HISTORY_CHARS) {
        localStorage.setItem(EXAM_HISTORY_KEY, serialized)
        return history[0].questions ? 'full' : 'summary'
      }
    } catch { /* tenta conservar o histórico dentro da cota disponível */ }
    const index = history.findLastIndex((item) => Array.isArray(item.questions))
    if (index === -1) return false
    const { questions, ...summary } = history[index]
    history[index] = summary
  }
}

function isExamDraft(data) {
  return Array.isArray(data?.questions) && data.questions.length > 0 &&
    Number.isInteger(data.current) && Boolean(data.questions[data.current]) &&
    data.answers && Array.isArray(data.yearsUsed) && Array.isArray(data.selectedDisciplines)
}

function readStoredDraft(storage) {
  const draft = readValue(storage, EXAM_DRAFT_KEY)
  return draft?.version === 2 && typeof draft.id === 'string' && isExamDraft(draft) ? draft : null
}

function draftWithTimer(draft, timer, legacy = false) {
  const previousSeconds = timer ?? draft.timeLeft
  const legacyTimes = typeof previousSeconds === 'number'
    ? { [draft.questions[draft.current].id]: previousSeconds }
    : previousSeconds
  const source = legacy ? timer?.milliseconds : timer?.draftId === draft.id ? timer.milliseconds : null
  const millisecondsByQuestion = Object.fromEntries(draft.questions.flatMap(({ id }) => {
    const value = source?.[id] ?? (legacy ? legacyTimes?.[id] * 1000 : undefined)
    return Number.isInteger(value) && value >= 0 ? [[id, value]] : []
  }))
  return { ...draft, millisecondsByQuestion }
}

export function readExamDraft() {
  const durable = readStoredDraft('localStorage')
  const tab = readStoredDraft('sessionStorage')
  if (tab && (!durable || (tab.id === durable.id && tab.savedAt >= durable.savedAt))) {
    return draftWithTimer(tab, readValue('sessionStorage', TIMER_KEY))
  }
  if (durable) return draftWithTimer(durable, readValue('localStorage', TIMER_KEY))

  const legacy = readValue('sessionStorage', LEGACY_DRAFT_KEY)
  if (legacy?.version !== 1 || !isExamDraft(legacy)) return null
  const migrated = draftWithTimer({ ...legacy, id: globalThis.crypto.randomUUID() }, readValue('sessionStorage', LEGACY_TIMER_KEY), true)
  if (saveExamDraft(migrated)) {
    setExamActiveInTab(migrated.id)
    return readExamDraft()
  }
  return migrated
}

export function examWasActiveInTab(draft) {
  try { return Boolean(draft && sessionStorage.getItem(ACTIVE_KEY) === draft.id) } catch { return false }
}

export function setExamActiveInTab(id) {
  try {
    if (id) sessionStorage.setItem(ACTIVE_KEY, id)
    else sessionStorage.removeItem(ACTIVE_KEY)
  } catch { /* o rascunho durável permanece disponível */ }
}

export function examDraftOwnedByPage(draft) {
  return draft?.owner === pageOwner
}

function clearExamLegacy() {
  try {
    sessionStorage.removeItem(LEGACY_DRAFT_KEY)
    sessionStorage.removeItem(LEGACY_TIMER_KEY)
  } catch { /* a cópia durável já foi gravada */ }
}

export function saveExamDraft(draft, { claim = false, id = draft?.id, requiresExisting = false } = {}) {
  for (const storage of ['localStorage', 'sessionStorage']) {
    try {
      const backend = globalThis[storage]
      const previous = readStoredDraft(storage)
      if (requiresExisting && !previous) continue
      if (previous && ((id && previous.id !== id) || (!claim && !examDraftOwnedByPage(previous)))) return 'conflict'
      if (draft) {
        const { millisecondsByQuestion, timeLeft, ...details } = draft
        const draftId = id || previous?.id || globalThis.crypto.randomUUID()
        const data = { ...details, id: draftId, version: 2, owner: pageOwner, savedAt: Date.now() }
        backend.setItem(EXAM_DRAFT_KEY, JSON.stringify(data))
        const timer = millisecondsByQuestion ?? (Number.isInteger(timeLeft) && timeLeft >= 0 ? { [draft.questions[draft.current].id]: timeLeft * 1000 } : null)
        if (timer) {
          backend.setItem(TIMER_KEY, JSON.stringify({ draftId, owner: pageOwner, milliseconds: timer }))
        }
      } else {
        backend.removeItem(EXAM_DRAFT_KEY)
        backend.removeItem(TIMER_KEY)
        if (storage === 'localStorage') {
          try {
            sessionStorage.removeItem(EXAM_DRAFT_KEY)
            sessionStorage.removeItem(TIMER_KEY)
          } catch { /* a cópia durável já foi removida */ }
        }
        setExamActiveInTab(null)
      }
      clearExamLegacy()
      return storage === 'localStorage' ? 'durable' : 'tab'
    } catch { /* tenta preservar ao menos na aba atual */ }
  }
  return requiresExisting ? 'conflict' : false
}

export function saveExamTimer(milliseconds, id) {
  for (const storage of ['localStorage', 'sessionStorage']) {
    try {
      const timer = readValue(storage, TIMER_KEY)
      const current = timer?.owner ? timer : readStoredDraft(storage)
      if (!current) continue
      const draftId = current.draftId || current.id
      if (current.owner !== pageOwner || (id && id !== draftId)) return false
      globalThis[storage].setItem(TIMER_KEY, JSON.stringify({ draftId, owner: pageOwner, milliseconds }))
      return true
    } catch { /* a última gravação do relógio permanece válida */ }
  }
  return false
}

export function migrateExamReviewIds(questions) {
  const candidateByLegacyId = new Map(questions.filter((item) => item.language &&
    (!item.examSource || item.examSource === 'enem') && !String(item.id).startsWith('vb-')).map((item) => [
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
