import React from 'react'
import { flushSync } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, Brain, CheckCircle2, XCircle, RotateCcw, Play, Loader2, Timer, History, Shuffle, Star, ChevronDown } from 'lucide-react'
import StudyPageHeader from '../components/StudyPageHeader.jsx'
import Skeleton from '../components/Skeleton.jsx'
import CountUp from '../components/CountUp.jsx'
import { toggleFavorite, isFavorite, updateFavoriteAnswer } from '../lib/favorites.js'
import { recordResult } from '../lib/spaced.js'
import { recordStudy, recordAnswer } from '../lib/progress.js'
import { askAI } from '../lib/ai.js'
import { EXAM_DRAFT_KEY, examDraftOwnedByPage, examWasActiveInTab, migrateExamReviewIds, readExamHistory, readExamDraft, saveExamDraft, saveExamHistory, saveExamTimer, setExamActiveInTab } from '../lib/examStorage.js'
import { areaLabels, examAreas, examFormats, examYears, loadExamYear, officialExamSchedule, officialExamUrl, recentExamYears } from '../lib/enemBank.js'
import { recentExamFiles, recentQuestions } from '../lib/recentEnem.js'
import { estimatePerformance } from '../lib/score.js'
import useModalFocus from '../lib/useModalFocus.js'
import { QuestionImageDialog, QuestionImageNotice, QuestionOption, QuestionOptionZoom, QuestionSource, QuestionStem } from '../components/QuestionContent.jsx'
import { buildQuestionContext } from '../lib/questionContext.js'
import LoadBoundary from '../components/LoadBoundary.jsx'

const AIResponse = React.lazy(() => import('../components/AIResponse.jsx'))

function ExamExplanation({ text }) {
  const fallback = <p className="whitespace-pre-line text-sm">{text}</p>
  return <LoadBoundary fallback={fallback}>
    <React.Suspense fallback={fallback}><AIResponse text={text} /></React.Suspense>
  </LoadBoundary>
}

const TIME_PER_QUESTION_MS = 180_000
const focusPanel = (heading) => {
  if (!heading) return
  heading.focus({ preventScroll: true })
  heading.scrollIntoView({ block: 'start' })
}
const readFormat = (draft) => Object.hasOwn(examFormats, draft?.format) ? draft.format : draft?.realExamMode ? 'combined' : 'custom'
const MODE_MOTION = {
  initial: { y: 12, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  exit: { y: -6, opacity: 0, transition: { duration: 0.15 } },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
}

const subjectsByArea = {
  Linguagens: 'Português',
  'Ciências Humanas': 'História',
  'Ciências da Natureza': 'Biologia',
  Matemática: 'Matemática'
}

function shuffle(items) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

function buildExamResult(questions, answers) {
  const responses = questions.map((question) => ({
    ...question, source: 'simulado', correctIndex: question.correct, correct: answers[question.id] === question.correct
  }))
  const overall = estimatePerformance(responses)
  const areas = Object.fromEntries([...new Set(questions.map((question) => question.area))]
    .map((area) => [area, estimatePerformance(responses.filter((item) => item.area === area))]))
  return {
    responses, overall, areas, correctCount: overall.correct, total: responses.length,
    unanswered: questions.filter((question) => answers[question.id] === undefined).length
  }
}

function toStudyItem(question, selected) {
  const { id, year, area, q, opts, files, altFiles, fileAlts, altFileAlts, language, questionNumber, sourceUrl, adapted, explain } = question
  return {
    id: 'sim-' + id, year, area, q, opts, files, altFiles, fileAlts, altFileAlts, questionNumber, sourceUrl, adapted, explain,
    language: language || undefined, correct: question.correctIndex ?? question.correct, source: 'simulado',
    topic: question.topic || area, subject: question.subject || area, userAnswer: selected
  }
}

function StudyOptions({ title, children }) {
  return <fieldset className="space-y-2">
    <legend className="block text-sm text-gray-600 dark:text-white/60">{title}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
}

function Choice({ selected, onClick, children }) {
  return <button type="button" aria-pressed={selected} onClick={onClick}
    className={'px-4 py-2 rounded-xl text-sm font-medium transition-colors ' +
      (selected ? 'bg-neon-cyan/20 border border-neon-cyan/60' : 'glass hover:bg-white/10')}>
    {children}
  </button>
}

export default function Simulados({ onOpenChat }) {
  const [draft, setDraft] = React.useState(readExamDraft)
  const [id, setId] = React.useState(draft?.id)
  const [mode, setMode] = React.useState(() => examWasActiveInTab(draft) ? 'exam' : 'intro')
  const [guideOpen, setGuideOpen] = React.useState(false)
  const [language, setLanguage] = React.useState(draft?.language ?? 'ingles')
  const [mixYears, setMixYears] = React.useState(true)
  const [selectedYear, setSelectedYear] = React.useState('2023')
  const [format, setFormat] = React.useState(readFormat(draft))
  const examFormat = examFormats[format]
  const realExamMode = Boolean(examFormat.seconds)
  const [totalTimeLeft, setTotalTimeLeft] = React.useState(() => draft?.deadline ? Math.max(0, Math.ceil((draft.deadline - Date.now()) / 1000)) : 0)
  const [showOnlyWrong, setShowOnlyWrong] = React.useState(false)
  const [selectedDisciplines, setSelectedDisciplines] = React.useState(draft?.selectedDisciplines ?? [...examAreas])
  const [quantity, setQuantity] = React.useState(20)
  const [shuffleOn, setShuffleOn] = React.useState(true)
  const [timerOn, setTimerOn] = React.useState(draft?.timerOn ?? true)
  const [questions, setQuestions] = React.useState(draft?.questions ?? [])
  const [answers, setAnswers] = React.useState(draft?.answers ?? {})
  const [current, setCurrent] = React.useState(draft?.current ?? 0)
  const [result, setResult] = React.useState(null)
  const [viewingHistory, setViewingHistory] = React.useState(false)
  const [error, setError] = React.useState('')
  const [loadingMsg, setLoadingMsg] = React.useState('')
  const [millisecondsByQuestion, setMillisecondsByQuestion] = React.useState(draft?.millisecondsByQuestion ?? {})
  const [history, setHistory] = React.useState(readExamHistory)
  const [yearsUsed, setYearsUsed] = React.useState(draft?.yearsUsed ?? [])
  const [deadline, setDeadline] = React.useState(draft?.deadline ?? null)
  const [explanations, setExplanations] = React.useState({})
  const [explaining, setExplaining] = React.useState({})
  const [dialogAction, setDialogAction] = React.useState('')
  const [storageMessage, setStorageMessage] = React.useState('')
  const [openReviews, setOpenReviews] = React.useState({})
  const [printing, setPrinting] = React.useState(false)
  const [loadingWarning, setLoadingWarning] = React.useState(draft?.loadingWarning ?? '')
  const [openImage, setOpenImage] = React.useState(null)
  const loadController = React.useRef(null)
  const confirmDialog = React.useRef(null)
  const cancelFinish = React.useRef(null)
  const skipped = React.useRef(new Set(Object.entries(draft?.millisecondsByQuestion || {}).filter(([, value]) => value === 0).map(([id]) => id)))
  const timerStore = React.useRef(millisecondsByQuestion)
  const activeTimer = React.useRef(null)
  const activeVisit = React.useRef(null)
  const durationByQuestion = React.useRef(draft?.durationByQuestion || {})
  const finishing = React.useRef(false)
  const persistence = React.useRef(null)
  const claimOnMount = React.useRef(mode === 'exam' && !examDraftOwnedByPage(draft))
  const [, refreshFavorite] = React.useState(0)
  const q = questions[current]
  const currentId = q?.id
  const timeLeft = Math.ceil((millisecondsByQuestion[currentId] ?? TIME_PER_QUESTION_MS) / 1000)
  const timerActive = !realExamMode && timerOn
  const expired = timerActive && timeLeft === 0
  const unanswered = questions.filter((item) => answers[item.id] === undefined).length
  const areas = examFormat.areas || selectedDisciplines
  const selectedRecent = !mixYears && recentExamYears.includes(selectedYear)

  useModalFocus(Boolean(dialogAction), confirmDialog, cancelFinish, () => setDialogAction(''))
  React.useEffect(() => () => loadController.current?.abort(), [])

  const onDraftConflict = React.useCallback(() => {
    persistence.current = 'conflict'
    setExamActiveInTab(null)
    setDraft(readExamDraft())
    setDialogAction('')
    setStorageMessage('O rascunho mudou em outra aba. Retome a versão mais recente se houver uma em andamento.')
    setMode('intro')
  }, [])

  const reportDraftSave = React.useCallback((status) => {
    if (status === 'conflict') {
      onDraftConflict()
      return
    }
    persistence.current = status
    setStorageMessage(status === 'tab' ? 'O navegador só conseguiu salvar nesta aba. Mantenha-a aberta para retomar.' :
      status ? '' : 'O navegador não conseguiu salvar o rascunho. Conclua o simulado antes de fechar a aba.')
  }, [onDraftConflict])

  React.useEffect(() => {
    if (mode !== 'exam' || !claimOnMount.current) return
    claimOnMount.current = false
    const latest = readExamDraft()
    if (latest?.id !== id) onDraftConflict()
    else reportDraftSave(saveExamDraft(latest, { claim: true }))
  }, [id, mode, onDraftConflict, reportDraftSave])

  React.useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== EXAM_DRAFT_KEY) return
      const latest = readExamDraft()
      if (mode === 'exam' && (!latest || latest.id !== id || !examDraftOwnedByPage(latest))) onDraftConflict()
      else if (mode === 'intro') setDraft(latest)
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [id, mode, onDraftConflict])
  React.useEffect(() => {
    if (mode !== 'result') return
    const prepare = () => flushSync(() => setPrinting(true))
    const cleanup = () => setPrinting(false)
    window.addEventListener('beforeprint', prepare)
    window.addEventListener('afterprint', cleanup)
    return () => {
      window.removeEventListener('beforeprint', prepare)
      window.removeEventListener('afterprint', cleanup)
    }
  }, [mode])

  const explainError = async (item) => {
    setExplaining((previous) => ({ ...previous, [item.id]: true }))
    try {
      const text = await askAI([
        { role: 'system', content: 'Você é um tutor do ENEM. Explique o raciocínio e o gabarito. Quando faltar uma imagem ou dado, diga o que não pode verificar. Use passos curtos em português.' },
        { role: 'user', content: buildQuestionContext(item, answers[item.id], { reveal: true }) }
      ], { max_tokens: 800 })
      setExplanations((previous) => ({ ...previous, [item.id]: text }))
    } catch (error) {
      setExplanations((previous) => ({ ...previous, [item.id]: error.message }))
    } finally {
      setExplaining((previous) => ({ ...previous, [item.id]: false }))
    }
  }

  const stopVisit = React.useCallback(() => {
    if (!activeVisit.current) return
    const { id, startedAt } = activeVisit.current
    durationByQuestion.current[id] = (durationByQuestion.current[id] || 0) + Math.max(0, Date.now() - startedAt)
    activeVisit.current = null
  }, [])

  React.useEffect(() => {
    if (mode !== 'exam' || !currentId) return
    const updateVisit = () => {
      if (document.hidden || !document.hasFocus()) stopVisit()
      else if (!activeVisit.current) activeVisit.current = { id: currentId, startedAt: Date.now() }
    }
    const persistVisit = () => {
      stopVisit()
      const saved = readExamDraft()
      if (saved?.id === id && examDraftOwnedByPage(saved)) saveExamDraft({ ...saved, durationByQuestion: durationByQuestion.current })
    }
    updateVisit()
    window.addEventListener('pageshow', updateVisit)
    window.addEventListener('focus', updateVisit)
    window.addEventListener('blur', stopVisit)
    window.addEventListener('pagehide', persistVisit)
    document.addEventListener('visibilitychange', updateVisit)
    return () => {
      persistVisit()
      window.removeEventListener('pageshow', updateVisit)
      window.removeEventListener('focus', updateVisit)
      window.removeEventListener('blur', stopVisit)
      window.removeEventListener('pagehide', persistVisit)
      document.removeEventListener('visibilitychange', updateVisit)
    }
  }, [mode, currentId, id, stopVisit])

  const syncTimer = React.useCallback((updateView = true) => {
    if (!activeTimer.current) return
    const { id, startedAt } = activeTimer.current
    const now = Date.now()
    activeTimer.current.startedAt = now
    const remaining = Math.max(0, (timerStore.current[id] ?? TIME_PER_QUESTION_MS) - Math.max(0, now - startedAt))
    timerStore.current = { ...timerStore.current, [id]: remaining }
    if (updateView) setMillisecondsByQuestion(timerStore.current)
    saveExamTimer(timerStore.current, id)
  }, [id])

  function goToQuestion(index) {
    if (index < 0 || index >= questions.length || index === current) return
    syncTimer()
    setCurrent(index)
  }

  const currentDraft = React.useCallback(() => ({
      id, questions, answers, current, timerOn, format, language, deadline, yearsUsed, selectedDisciplines,
      loadingWarning, durationByQuestion: durationByQuestion.current
  }), [id, questions, answers, current, timerOn, format, language, deadline, yearsUsed, selectedDisciplines, loadingWarning])

  React.useEffect(() => {
    if (mode === 'exam' && persistence.current !== 'conflict') {
      reportDraftSave(saveExamDraft(currentDraft(), { requiresExisting: Boolean(persistence.current) }))
    }
  }, [mode, currentDraft, reportDraftSave])

  React.useEffect(() => {
    if (mode !== 'exam' || !timerActive || !currentId || expired) return
    activeTimer.current = { id: currentId, startedAt: Date.now() }
    const interval = setInterval(syncTimer, 1000)
    window.addEventListener('pagehide', syncTimer)
    return () => {
      syncTimer(false)
      activeTimer.current = null
      clearInterval(interval)
      window.removeEventListener('pagehide', syncTimer)
    }
  }, [mode, timerActive, currentId, expired, syncTimer])

  React.useEffect(() => {
    if (mode !== 'exam' || !expired || skipped.current.has(currentId)) return
    skipped.current.add(currentId)
    const next = questions.findIndex((item, index) => index > current && millisecondsByQuestion[item.id] !== 0)
    if (next !== -1) setCurrent(next)
  }, [mode, expired, currentId, questions, current, millisecondsByQuestion])

  React.useEffect(() => {
    if (mode !== 'exam' || !realExamMode || !deadline) return
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setTotalTimeLeft(remaining)
      if (!remaining) finishRef.current()
    }
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [mode, realExamMode, deadline])

  const fetchExam = async () => {
    if (!areas.length) {
      setError('Selecione ao menos uma área.')
      return
    }
    loadController.current?.abort()
    const controller = new AbortController()
    loadController.current = controller
    setError('')
    setLoadingWarning('')
    setMode('loading')
    setLoadingMsg('Buscando questões do ENEM…')

    try {
      const sourceYears = mixYears
        ? shuffle(examYears)
        : [selectedYear, ...examYears.filter((year) => year !== selectedYear)]
      const selectedByYear = []
      const unavailable = []
      const matchesAreas = (item) => areas.includes(item.discipline)
      const complete = () => areas.every((area) => selectedByYear.flat().filter((item) => item.discipline === area).length >= 45)
      const available = () => selectedByYear.reduce((sum, items) => sum + items.length, 0)
      const goal = Math.max(1, Math.floor(quantity || 20))
      let lastFailure
      for (const year of sourceYears) {
        setLoadingMsg('Buscando questões do ENEM ' + year + '…')
        try {
          const items = recentExamYears.includes(year) ? recentQuestions[year] ?? [] : await loadExamYear(year, language, controller.signal)
          const eligible = items.filter(matchesAreas)
          if (eligible.length) selectedByYear.push(eligible)
        } catch (failure) {
          controller.signal.throwIfAborted()
          unavailable.push(year)
          lastFailure = failure
          if (!mixYears && !realExamMode) throw failure
          if (failure.code === 'ENEM_RATE_LIMIT' || unavailable.length >= 3) break
        }
        if (!mixYears && (!realExamMode || complete())) break
        if (mixYears && selectedByYear.length >= 2 && (realExamMode ? complete() : available() >= goal || selectedByYear.length >= 3)) break
      }

      controller.signal.throwIfAborted()
      if (mixYears && !realExamMode && (!available() || (areas.includes('matematica') && quantity !== 9999))) {
        const recent = recentExamYears.flatMap((year) => recentQuestions[year]).filter(matchesAreas)
        if (recent.length) selectedByYear.push(recent)
      }

      if (!available()) throw lastFailure || new Error(selectedRecent ? 'A seleção desta edição ainda não contém itens das áreas escolhidas.' : 'Nenhuma questão encontrada para esses filtros.')
      if (realExamMode && !complete()) throw lastFailure || new Error('O banco não tem 45 questões válidas para todas as áreas deste formato.')
      const orderItems = (groups) => {
        const arranged = shuffleOn ? groups.map(shuffle) : groups
        if (!mixYears) return arranged.flat()
        const mixed = []
        const max = Math.max(...arranged.map((group) => group.length))
        for (let index = 0; index < max; index++) {
          for (const group of arranged) if (group[index]) mixed.push(group[index])
        }
        return mixed
      }
      const candidates = realExamMode
        ? areas.flatMap((area) => orderItems(selectedByYear.map((items) => items.filter((item) => item.discipline === area))).slice(0, 45))
        : orderItems(selectedByYear).slice(0, goal)
      const years = [...new Set(candidates.map((item) => String(item.year)))]
      const warnings = []
      if (unavailable.length) warnings.push('Alguns anos estavam indisponíveis.')
      if (!mixYears && years.some((year) => year !== selectedYear)) warnings.push('Outros anos completaram as áreas do simulado.')
      if (!mixYears && !selectedRecent && areas.includes('linguagens') && !selectedByYear.flat().some((item) => item.language === language)) {
        warnings.push('O banco não tem questões de ' + (language === 'ingles' ? 'inglês' : 'espanhol') + ' nesta edição.')
      }
      if (candidates.some((item) => item.adapted)) warnings.push('Este simulado inclui questões adaptadas dos cadernos oficiais.')
      if (!realExamMode && quantity !== 9999 && candidates.length < goal) warnings.push('Foram encontradas ' + candidates.length + ' questões para estes filtros.')
      if (readExamDraft()) {
        onDraftConflict()
        return
      }
      const nextId = crypto.randomUUID()
      const nextDeadline = realExamMode ? Date.now() + examFormat.seconds * 1000 : null
      const warning = warnings.join(' ')
      const status = saveExamDraft({
        id: nextId, questions: candidates, answers: {}, current: 0, timerOn, format, language, deadline: nextDeadline,
        yearsUsed: years, selectedDisciplines, loadingWarning: warning, millisecondsByQuestion: {}
      })
      reportDraftSave(status)
      if (status === 'conflict') return
      setExamActiveInTab(nextId)
      setId(nextId)
      setLoadingWarning(warning)
      migrateExamReviewIds(candidates)
      setYearsUsed(years)
      setQuestions(candidates)
      setAnswers({})
      setCurrent(0)
      timerStore.current = {}
      setMillisecondsByQuestion({})
      skipped.current.clear()
      durationByQuestion.current = {}
      finishing.current = false
      setResult(null)
      setViewingHistory(false)
      setShowOnlyWrong(false)
      setOpenReviews({})
      setExplanations({})
      setExplaining({})
      setTotalTimeLeft(examFormat.seconds || 0)
      setDeadline(nextDeadline)
      setMode('exam')
    } catch (error) {
      if (controller.signal.aborted) return
      setError(error.message || 'Erro ao carregar a prova.')
      setMode('config')
    } finally {
      if (loadController.current === controller) loadController.current = null
    }
  }

  const handleAnswer = (id, index) => {
    syncTimer()
    if (timerActive && timerStore.current[id] === 0) return
    setAnswers((previous) => ({ ...previous, [id]: index }))
    updateFavoriteAnswer('sim-' + id, index)
  }

  const finish = React.useCallback(() => {
    if (finishing.current) return
    finishing.current = true
    const status = saveExamDraft(null, { id, requiresExisting: Boolean(persistence.current) })
    if (status === 'conflict') {
      finishing.current = false
      onDraftConflict()
      return
    }
    stopVisit()
    setDraft(null)
    setDeadline(null)
    setDialogAction('')
    const outcome = buildExamResult(questions, answers)
    for (const item of outcome.responses) {
      if (answers[item.id] === undefined) continue
      recordResult(toStudyItem(item, answers[item.id]), item.correct)
      recordAnswer({ subject: item.area, correct: item.correct, source: 'simulado', durationMs: durationByQuestion.current[item.id] || 0 })
    }
    const answered = outcome.total - outcome.unanswered
    if (answered) recordStudy(answered)
    const saved = saveExamHistory({
      id,
      date: new Date().toLocaleString('pt-BR'),
      year: yearsUsed.join(', '),
      overall: outcome.overall.score,
      method: 'performance-v2',
      correctCount: outcome.correctCount,
      total: outcome.total,
      disciplines: examFormats[format].areas || selectedDisciplines,
      questions: questions.map((item) => ({ ...toStudyItem(item, answers[item.id]), id: item.id, answerKeyUrl: item.answerKeyUrl }))
    })
    setStorageMessage(saved === 'full' ? '' : saved ? 'O navegador salvou a pontuação. Baixe o gabarito para guardar as questões e respostas.' :
      'Não foi possível salvar este simulado. Baixe o gabarito para guardar o resultado.')
    setHistory(readExamHistory())
    setResult(outcome)
    setMode('result')
  }, [id, questions, answers, yearsUsed, selectedDisciplines, format, stopVisit, onDraftConflict])

  const finishRef = React.useRef(finish)
  React.useLayoutEffect(() => { finishRef.current = finish }, [finish])

  const requestFinish = () => {
    if (unanswered) setDialogAction('finish')
    else finish()
  }

  const suspendExam = () => {
    syncTimer()
    stopVisit()
    const status = saveExamDraft({ ...currentDraft(), millisecondsByQuestion: timerStore.current })
    reportDraftSave(status)
    if (!status || status === 'conflict') return
    setExamActiveInTab(null)
    setDraft(readExamDraft())
    setMode('intro')
  }

  const resumeExam = () => {
    const latest = readExamDraft()
    if (!latest) {
      onDraftConflict()
      return
    }
    const status = saveExamDraft(latest, { claim: true, requiresExisting: true })
    reportDraftSave(status)
    if (!status || status === 'conflict') return
    setExamActiveInTab(latest.id)
    setDraft(latest)
    setId(latest.id)
    setFormat(readFormat(latest))
    setLanguage(latest.language || 'ingles')
    setTimerOn(latest.timerOn ?? true)
    setSelectedDisciplines(latest.selectedDisciplines)
    setQuestions(latest.questions)
    setAnswers(latest.answers)
    setCurrent(latest.current)
    setYearsUsed(latest.yearsUsed)
    setLoadingWarning(latest.loadingWarning || '')
    setDeadline(latest.deadline || null)
    setTotalTimeLeft(latest.deadline ? Math.max(0, Math.ceil((latest.deadline - Date.now()) / 1000)) : 0)
    const timer = latest.millisecondsByQuestion || {}
    timerStore.current = timer
    setMillisecondsByQuestion(timer)
    skipped.current = new Set(Object.keys(timer).filter((key) => timer[key] === 0))
    durationByQuestion.current = latest.durationByQuestion || {}
    finishing.current = false
    setViewingHistory(false)
    setMode('exam')
  }

  const discardExam = () => {
    const status = saveExamDraft(null, { claim: true, id: draft.id, requiresExisting: true })
    reportDraftSave(status)
    setDialogAction('')
    if (status && status !== 'conflict') setDraft(null)
  }

  const reviewAttempt = (item) => {
    const submitted = Object.fromEntries(item.questions.flatMap((question) => (
      Number.isInteger(question.userAnswer) ? [[question.id, question.userAnswer]] : []
    )))
    setAnswers(submitted)
    setResult(buildExamResult(item.questions, submitted))
    setOpenReviews({})
    setShowOnlyWrong(false)
    setExplanations({})
    setExplaining({})
    setViewingHistory(true)
    setStorageMessage('')
    setMode('result')
  }

  const reset = () => {
    setDraft(readExamDraft())
    setQuestions([])
    setAnswers({})
    setCurrent(0)
    setResult(null)
    setExplanations({})
    setDeadline(null)
    setStorageMessage('')
    setMode('intro')
  }

  const weakestArea = Object.entries(result?.areas || {}).sort(([, a], [, b]) => a.correct / a.total - b.correct / b.total)[0]?.[0]
  const formatTime = (seconds, showHours = false) => [
    ...(showHours ? [Math.floor(seconds / 3600)] : []),
    String(Math.floor(seconds / 60) % (showHours ? 60 : Infinity)).padStart(2, '0'),
    String(seconds % 60).padStart(2, '0')
  ].join(':')

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
      <StudyPageHeader description="Treine com questões oficiais e acompanhe seus acertos por área.">
        Simulados do ENEM
      </StudyPageHeader>
      {storageMessage && <p role="status" className="study-card mb-4 text-sm text-muted">{storageMessage}</p>}

      <AnimatePresence mode="wait">
        {mode === 'intro' && (
          <motion.div key="intro" {...MODE_MOTION} className="space-y-8">
            {draft ? <section className="study-card space-y-3" aria-labelledby="simulado-rascunho">
              <h2 id="simulado-rascunho" tabIndex={-1} ref={focusPanel} className="scroll-mt-28 font-display text-xl font-bold">Simulado em andamento</h2>
              <p className="text-sm text-muted">
                {examFormats[readFormat(draft)].label} · {Object.keys(draft.answers).length} de {draft.questions.length} respondidas
              </p>
              {draft.deadline ? <p className="text-sm text-muted">O cronômetro geral segue correndo ao sair, inclusive depois de fechar a aba.</p> :
                draft.timerOn && <p className="text-sm text-muted">O cronômetro por questão pausa enquanto você estiver fora do simulado.</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={resumeExam} className="btn btn-primary">Retomar simulado</button>
                <button type="button" onClick={() => setDialogAction('discard')} className="btn btn-ghost">Descartar rascunho</button>
              </div>
            </section> : <section aria-labelledby="simulado-formatos">
              <h2 id="simulado-formatos" tabIndex={-1} ref={focusPanel} className="mb-3 scroll-mt-28 font-display text-xl font-bold">Escolha o formato</h2>
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  ['first', 'Linguagens e Ciências Humanas'],
                  ['second', 'Matemática e Ciências da Natureza'],
                  ['custom', 'Escolha áreas e quantidade']
                ].map(([key, details]) => (
                  <button key={key} type="button" onClick={() => { setFormat(key); setMode('config') }}
                    className={`study-card hover-card flex w-full items-center justify-between gap-3 text-left ${key === 'custom' ? 'md:col-span-2' : 'study-card-action'}`}>
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-bold">{examFormats[key].label}</span>
                      <span className="mt-1 block text-sm text-muted">{details}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm font-semibold text-accent">
                      {examFormats[key].duration || 'Tempo flexível'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </section>}

            <section className="study-card" aria-labelledby="enem-edicoes">
              <h2 id="enem-edicoes" className="font-display text-xl font-bold">Provas recentes do Inep</h2>
              <p className="mt-2 text-sm text-muted">Use os cadernos completos para consultar questões, propostas de redação e gabaritos. O simulado também inclui uma seleção adaptada de Matemática dessas edições.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {recentExamYears.map((year) => <div key={year} className="space-y-2 rounded-xl border border-line p-4">
                  <a className="inline-block font-bold text-accent underline" href={officialExamUrl(year)} target="_blank" rel="noreferrer">ENEM {year}</a>
                  {[1, 2].map((day) => {
                    const files = recentExamFiles(year, day)
                    return <div className="flex flex-wrap gap-x-3 text-sm" key={day}>
                      <a className="underline" href={files.exam} target="_blank" rel="noreferrer" aria-label={day + 'º dia, caderno do ENEM ' + year}>{day}º dia</a>
                      <a className="underline" href={files.answers} target="_blank" rel="noreferrer" aria-label={'Gabarito do ' + day + 'º dia do ENEM ' + year}>Gabarito</a>
                    </div>
                  })}
                </div>)}
              </div>
            </section>

            <div className="glass rounded-3xl p-6 sm:p-8">
              <button
                type="button"
                onClick={() => setGuideOpen((open) => !open)}
                aria-expanded={guideOpen}
                aria-controls="guia-resultado"
                className="flex w-full items-center justify-between gap-4 text-left"
              >
                <span className="flex items-center gap-3">
                  <Brain className="h-5 w-5 text-neon-cyan" />
                  <span className="font-display text-xl font-bold">Como ler seu resultado</span>
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-gray-500 transition-transform duration-200 dark:text-white/50 ${guideOpen ? 'rotate-180' : ''}`} />
              </button>

              <div id="guia-resultado" className="acc-panel" data-open={guideOpen}>
                <div>
                  <div className="space-y-6 pt-6 text-gray-700 dark:text-white/80 leading-relaxed">
                    <div>
                      <h3 className="font-display font-semibold text-lg mb-2 text-accent">Índice diagnóstico, não nota oficial</h3>
                      <p>O resultado do StudyHub usa a proporção de acertos para criar um <strong>índice de 0 a 1000</strong> e uma faixa de incerteza. Ele serve para acompanhar sua evolução e comparar tentativas com quantidade parecida de questões.</p>
                    </div>
                    <div>
                      <h3 className="font-display font-semibold text-lg mb-2">Por que não é a TRI do INEP?</h3>
                      <ul className="space-y-2 list-disc list-inside text-gray-600 dark:text-white/70">
                        <li>A TRI oficial exige parâmetros calibrados de cada item (discriminação, dificuldade e acerto ao acaso).</li>
                        <li>Esses parâmetros e a conversão oficial para a escala de notas não são fornecidos pela API de questões.</li>
                        <li>Por isso, o site não chama este resultado de “nota ENEM” e não tenta prever uma nota oficial.</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-display font-semibold text-lg mb-2">Use o resultado para estudar melhor</h3>
                      <ul className="space-y-2 list-disc list-inside text-gray-600 dark:text-white/70">
                        <li>Observe os acertos por área e revise os erros com a IA.</li>
                        <li>Compare seu índice apenas entre simulados de configuração semelhante.</li>
                      </ul>
                      <p className="mt-3 text-gray-800 dark:text-white/90 font-medium">Quanto mais questões você responder, mais estreita tende a ser a faixa de incerteza do índice.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {history.some((entry) => entry.method === 'performance-v2') && (
              <div className="glass rounded-3xl p-8">
                <h2 className="font-display text-xl font-bold mb-4">Evolução do índice</h2>
              <div className="flex items-end gap-2 h-32">
                  {history.filter((h) => h.method === 'performance-v2').slice(0, 10).reverse().map((h, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <div
                        className="w-full bg-gradient-to-t from-neon-cyan to-neon-violet rounded-t-lg transition-all"
                        style={{ height: `${Math.max(4, (h.overall / 1000) * 100)}%` }}
                        title={`${h.overall}`}
                      />
                      <span className="text-[9px] text-gray-500 dark:text-white/40">{h.overall}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 dark:text-white/50 mt-3">Últimas tentativas no novo índice (mais recente à direita). Resultados antigos não são comparáveis.</p>
              </div>
            )}

            {history.length > 0 && (
              <div className="glass rounded-3xl p-8">
                <div className="flex items-center gap-2 mb-4">
                  <History className="w-5 h-5 text-neon-cyan" />
                  <h2 className="font-display text-xl font-bold">Histórico de tentativas</h2>
                </div>
                <div className="space-y-2 max-h-[260px] overflow-y-auto scrollbar-thin pr-1">
                  {history.map((h, i) => (
                    <div key={h.id || i} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white/5 text-sm">
                      <div>
                        <div className="font-medium">{h.year} · {h.total} {h.total === 1 ? 'questão' : 'questões'}</div>
                        <div className="text-xs text-gray-500 dark:text-white/50">{h.date} · {h.disciplines.map((area) => areaLabels[area] || area).join(', ')}</div>
                        {!h.questions && <p className="mt-1 text-xs text-muted">Resumo da tentativa</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="font-display font-bold text-neon-cyan">{h.overall} {h.method !== 'performance-v2' && <span className="text-xs font-normal">método anterior</span>}</div>
                        {h.questions && <button type="button" onClick={() => reviewAttempt(h)} aria-label={'Rever gabarito de ' + h.date}
                          className="btn btn-ghost">Rever gabarito</button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {mode === 'config' && (
          <motion.div key="config" {...MODE_MOTION} className="study-card space-y-6">
            <h2 tabIndex={-1} ref={focusPanel} className="scroll-mt-28 font-display text-2xl font-bold">Configurar simulado</h2>

            <StudyOptions title="Formato">
              {Object.entries(examFormats).map(([key, item]) => (
                <Choice key={key} selected={key === format} onClick={() => setFormat(key)}>
                  {item.label}{item.duration ? ' · ' + item.duration : ''}
                </Choice>
              ))}
            </StudyOptions>
            {realExamMode && <div className="space-y-2 text-sm text-muted">
              <p>{examFormat.areas.map((area) => areaLabels[area]).join(' e ')}. As 45 questões por área seguem a distribuição atual, com correção no fim. Se necessário, o banco completa a seleção com outros anos.</p>
              {format !== 'second' && <p>A redação não é aplicada nem corrigida aqui. Se quiser praticá-la, reserve parte do tempo do primeiro dia e use a proposta do caderno oficial.</p>}
              {format === 'combined' && <p>O formato de 180 questões reúne os dois dias em uma sessão contínua. No ENEM, a aplicação é dividida em dois dias.</p>}
              <a href={officialExamSchedule} target="_blank" rel="noreferrer" className="underline">Como o Inep organiza os dois dias</a>
            </div>}

            {areas.includes('linguagens') && <StudyOptions title="Língua estrangeira">
              <Choice selected={language === 'ingles'} onClick={() => setLanguage('ingles')}>Inglês</Choice>
              <Choice selected={language === 'espanhol'} onClick={() => setLanguage('espanhol')}>Espanhol</Choice>
            </StudyOptions>}

            <StudyOptions title="Ano das questões">
              <Choice selected={mixYears} onClick={() => setMixYears(!mixYears)}>
                <Shuffle className="w-4 h-4 inline mr-1" /> Misturar anos
              </Choice>
              {!mixYears && <select aria-label="Ano do ENEM" value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)}
                className="glass rounded-xl px-4 py-2 bg-transparent">
                <optgroup label="Seleções de edições recentes">
                  {recentExamYears.map((year) => <option key={year} value={year}>{year} · seleção</option>)}
                </optgroup>
                <optgroup label="Banco ENEM.dev">
                  {examYears.map((year) => <option key={year} value={year}>{year}</option>)}
                </optgroup>
              </select>}
            </StudyOptions>
            {mixYears && !realExamMode && <p className="text-sm text-muted">A seleção varia a cada simulado e pode combinar até três edições do banco com itens recentes adaptados.</p>}
            {selectedRecent && <p className="text-sm text-muted">
              A edição recente oferece uma seleção de questões adaptadas de Matemática.{' '}
              <a href={officialExamUrl(selectedYear)} target="_blank" rel="noreferrer" className="underline">Ver cadernos completos e gabaritos do Inep</a>
            </p>}

            {!realExamMode && <>
              <StudyOptions title="Áreas">
                {examAreas.map((area) => (
                  <Choice key={area} selected={selectedDisciplines.includes(area)}
                    onClick={() => setSelectedDisciplines((previous) => previous.includes(area)
                      ? previous.filter((value) => value !== area) : [...previous, area])}>
                    {areaLabels[area]}
                  </Choice>
                ))}
              </StudyOptions>
              <StudyOptions title="Quantidade de questões">
                <input aria-label="Quantidade desejada de questões" type="number" min={1} max={9999} value={quantity === 9999 ? '' : quantity}
                  placeholder={quantity === 9999 ? 'Todas' : '20'}
                  onChange={(event) => setQuantity(event.target.value === '' ? '' : Math.min(9998, Math.max(1, Number(event.target.value) || 1)))}
                  className="w-28 glass rounded-xl px-4 py-2 bg-transparent" />
                {[10, 20, 30, 50, 100, 180].map((value) => (
                  <Choice key={value} selected={value === quantity} onClick={() => setQuantity(value)}>{value}</Choice>
                ))}
                <Choice selected={quantity === 9999} onClick={() => setQuantity(9999)}>Todas da seleção</Choice>
              </StudyOptions>
            </>}

            <div className="flex items-center gap-3 flex-wrap">
              <Choice selected={shuffleOn} onClick={() => setShuffleOn(!shuffleOn)}>
                <Shuffle className="w-4 h-4 inline mr-1" /> Embaralhar questões
              </Choice>
              {!realExamMode && <Choice selected={timerOn} onClick={() => setTimerOn(!timerOn)}>
                <Timer className="w-4 h-4 inline mr-1" /> 3 min por questão
              </Choice>}
            </div>

            {error && <p role="alert" className="text-rose-700 dark:text-rose-300 text-sm">{error}</p>}

            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => setMode('intro')} className="btn btn-ghost">Voltar</button>
              <button type="button" onClick={fetchExam} className="btn btn-primary">
                <Play className="w-4 h-4" /> Carregar prova
              </button>
            </div>
          </motion.div>
        )}

        {mode === 'loading' && (
          <motion.div key="loading" {...MODE_MOTION} className="glass rounded-3xl p-6 sm:p-12 text-center">
            <p role="status" className="text-muted">{loadingMsg}</p>
            <div aria-hidden="true" className="mt-6 space-y-4 text-left">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-14 w-full" count={3} />
            </div>
            <button type="button" onClick={() => { loadController.current?.abort(); setMode('config') }} className="btn btn-ghost mt-4">Cancelar</button>
          </motion.div>
        )}

        {mode === 'exam' && q && (
          <motion.div key="exam" {...MODE_MOTION} className="study-card">
            {loadingWarning && <p role="status" className="mb-4 text-sm text-muted">{loadingWarning}</p>}
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <p tabIndex={-1} ref={focusPanel} className="scroll-mt-28 text-sm text-muted">Questão {current + 1} de {questions.length} · {q.area} · ENEM {q.year}{q.adapted && ' · Adaptada'}</p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => {
                  toggleFavorite(toStudyItem(q, answers[q.id]))
                  refreshFavorite((value) => value + 1)
                }} aria-pressed={isFavorite('sim-' + q.id)} aria-label="Questão favorita" className="btn btn-ghost min-h-11 px-3">
                  <Star className="w-4 h-4" fill={isFavorite('sim-' + q.id) ? 'currentColor' : 'none'} />
                </button>
                {(realExamMode || timerActive) && <div role="timer" aria-live="off" aria-label={realExamMode ? 'Tempo restante da prova' : 'Tempo restante da questão'}
                  className={'inline-flex items-center gap-1.5 text-sm font-mono px-3 py-1.5 rounded-lg ' + (!realExamMode && timeLeft <= 30 ? 'text-rose-700 dark:text-rose-300' : '')}>
                  <Timer className="w-4 h-4" /> {realExamMode ? formatTime(totalTimeLeft, true) : formatTime(timeLeft)}
                </div>}
                <span className="text-sm text-muted">{questions.length - unanswered} de {questions.length} respondidas</span>
              </div>
            </div>
            <div className="mb-5 h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label="Questões respondidas" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={questions.length - unanswered}>
              <div className="bar-smooth h-full bg-neon-cyan" style={{ transform: `scaleX(${(questions.length - unanswered) / questions.length})` }} />
            </div>
            <nav className="mb-6 flex max-h-36 flex-wrap gap-1 overflow-y-auto scrollbar-thin pr-1" aria-label="Navegação das questões">
              {questions.map((item, index) => (
                <button type="button" key={item.id} onClick={() => goToQuestion(index)} aria-current={index === current ? 'step' : undefined}
                  aria-label={'Ir para questão ' + (index + 1) + (answers[item.id] !== undefined ? ', respondida' : '') + (timerActive && millisecondsByQuestion[item.id] === 0 ? ', tempo esgotado' : '')}
                  className={'min-h-9 min-w-9 rounded-md text-xs font-semibold ' + (index === current ? 'bg-neon-cyan text-ink-950' : answers[item.id] !== undefined ? 'bg-neon-violet/25' : 'glass hover:bg-white/10')}>
                  {index + 1}
                </button>
              ))}
            </nav>

            <div key={q.id} className="question-enter space-y-5">
              <QuestionStem question={q} onZoom={setOpenImage} />
              {expired && <p role="status" className="text-sm text-rose-700 dark:text-rose-300">O tempo desta questão terminou.</p>}
              <div role="group" aria-label="Alternativas" className="space-y-3 mb-8">
                {q.opts.map((_, index) => <div key={index} className="grid gap-2">
                  <button type="button" onClick={() => handleAnswer(q.id, index)} aria-pressed={answers[q.id] === index}
                    disabled={expired} className={'answer-choice w-full text-left px-4 py-3 rounded-2xl border ' +
                    (answers[q.id] === index ? 'bg-neon-cyan/20 border-neon-cyan/60' : 'glass hover:bg-white/10 border-gray-200 dark:border-white/10')}>
                    <span className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-sm font-bold shrink-0">{String.fromCharCode(65 + index)}</span>
                      <QuestionOption question={q} index={index} />
                    </span>
                  </button>
                  <QuestionOptionZoom question={q} index={index} onZoom={setOpenImage} />
                </div>)}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => goToQuestion(current - 1)} disabled={current === 0} className="btn btn-ghost disabled:opacity-40">Anterior</button>
              {current < questions.length - 1 && <button type="button" onClick={() => goToQuestion(current + 1)} className="btn btn-primary">Próxima questão</button>}
              {current === questions.length - 1 && <button type="button" onClick={requestFinish} className="btn btn-primary">Finalizar e corrigir</button>}
            </div>
            {current < questions.length - 1 && <button type="button" onClick={requestFinish} className="mt-5 text-sm underline no-print">Finalizar simulado</button>}
            <div className="mt-5 flex flex-wrap items-center gap-3 no-print">
              <button type="button" onClick={suspendExam} className="btn btn-ghost">Sair e retomar depois</button>
              {timerOn || deadline ? <p className="text-sm text-muted">{realExamMode ? 'O cronômetro geral continua ao sair.' :
                'O cronômetro por questão pausa ao sair.'}</p> : null}
            </div>
          </motion.div>
        )}

        {mode === 'result' && result && (
          <motion.div key="result" {...MODE_MOTION} className="space-y-6">
            <section className="glass rounded-3xl p-6 sm:p-8 text-center" aria-labelledby="resultado-simulado">
              <h2 id="resultado-simulado" tabIndex={-1} ref={focusPanel} className="scroll-mt-28 font-display text-2xl font-bold">Resultado do simulado</h2>
              <p className="my-3 font-display text-5xl font-bold text-gradient"><CountUp value={result.correctCount} /> de {result.total}</p>
              <p className="text-sm text-muted">Acertos{result.unanswered ? ' · Em branco: ' + result.unanswered : ''}</p>
              <p className="mt-5 text-sm">Índice diagnóstico {result.overall.score} de 1000 · Faixa estimada {result.overall.low}–{result.overall.high}</p>
              <p className="mt-2 text-xs text-muted">A faixa estima a proporção de acertos com 95% de confiança sob a hipótese de questões comparáveis e independentes. A nota TRI oficial segue outro método.</p>
            </section>

            {printing && <section className="print-only">
              <h2>Questões e respostas</h2>
              {result.responses.map((item, index) => <div key={item.id} className="print-question">
                <strong>{index + 1}. {item.area} · ENEM {item.year}{item.adapted && ' · Adaptada'}</strong>
                <QuestionStem question={item} print />
                {item.opts.map((_, i) => <div key={i}>{String.fromCharCode(65 + i)}) <QuestionOption question={item} index={i} print /></div>)}
                <p>Sua resposta: {answers[item.id] === undefined ? 'Em branco' : String.fromCharCode(65 + answers[item.id])} · Gabarito: {String.fromCharCode(65 + item.correctIndex)}</p>
              </div>)}
            </section>}

            <section className="glass rounded-3xl p-6 sm:p-8" aria-labelledby="areas-simulado">
              <h2 id="areas-simulado" className="font-display text-xl font-bold mb-4">Desempenho por área</h2>
              <div className="space-y-3">
                {Object.entries(result.areas).map(([area, estimate]) => (
                  <div key={area} className="grid gap-1 sm:grid-cols-[10rem_1fr_8rem] sm:items-center">
                    <div className="text-sm font-medium">{area}</div>
                    <progress className="w-full" max={estimate.total} value={estimate.correct} aria-label={'Acertos em ' + area} />
                    <div className="text-sm sm:text-right">{estimate.correct}/{estimate.total} acertos</div>
                  </div>
                ))}
              </div>
              {result.correctCount < result.total && weakestArea && <div className="mt-6 border-t border-line pt-4">
                <p className="text-sm">Comece a revisão por <strong>{weakestArea}</strong>, a área com a menor proporção de acertos.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.total - result.unanswered > result.correctCount && <Link className="btn btn-primary"
                    to={'/quiz/' + encodeURIComponent(subjectsByArea[weakestArea] || 'Geral') + '?estudo=erros&materia=' + encodeURIComponent(weakestArea)}>Abrir caderno de erros</Link>}
                  <Link className="btn btn-ghost" to={'/quiz/' + encodeURIComponent(subjectsByArea[weakestArea] || 'Geral') + '?estudo=treino'}>Escolher treino</Link>
                </div>
              </div>}
            </section>

            <section className="glass rounded-3xl p-6 sm:p-8 no-print" aria-labelledby="gabarito-simulado">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h2 id="gabarito-simulado" className="font-display text-xl font-bold">Gabarito</h2>
                <Choice selected={showOnlyWrong} onClick={() => setShowOnlyWrong(!showOnlyWrong)}>Erros e itens em branco</Choice>
              </div>
              <div className="space-y-3">
                {result.responses.map((item, index) => (showOnlyWrong && item.correct ? null :
                  <details key={item.id} open={openReviews[item.id] || undefined} className="rounded-xl glass px-4"
                    onToggle={(event) => {
                      const expanded = event.currentTarget.open
                      setOpenReviews((previous) => Boolean(previous[item.id]) === expanded ? previous : { ...previous, [item.id]: expanded })
                    }}>
                    <summary className="cursor-pointer py-3 text-sm">
                      {item.correct ? <CheckCircle2 aria-hidden className="mr-2 inline h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : <XCircle aria-hidden className="mr-2 inline h-4 w-4 text-rose-600 dark:text-rose-400" />}
                      Questão {index + 1} · {item.area} · {item.correct ? 'Correta' : answers[item.id] === undefined ? 'Em branco' : 'Incorreta'}
                    </summary>
                    {openReviews[item.id] && <div className="mb-5 space-y-3 text-sm">
                      <QuestionStem question={item} onZoom={setOpenImage} />
                      <ol type="A" className="space-y-2 pl-6">
                        {item.opts.map((_, optionIndex) => <li key={optionIndex} className="list-[upper-alpha]"><QuestionOption question={item} index={optionIndex} onZoom={setOpenImage} /></li>)}
                      </ol>
                      <p>Sua resposta: {answers[item.id] !== undefined ? String.fromCharCode(65 + answers[item.id]) : 'em branco'} · Gabarito: <strong>{String.fromCharCode(65 + item.correctIndex)}</strong></p>
                      {item.explain && <ExamExplanation text={item.explain} />}
                      <p className="text-muted"><QuestionSource question={{ ...item, source: 'simulado', sourceUrl: item.sourceUrl || officialExamUrl(item.year) }} />
                        {item.adapted && <> · <a href={item.answerKeyUrl || recentExamFiles(item.year, 2).answers} target="_blank" rel="noreferrer" className="underline">Gabarito oficial</a></>}
                      </p>
                      <QuestionImageNotice question={item} />
                      <div className="flex flex-wrap gap-2">
                        {!item.correct && <button type="button" disabled={explaining[item.id]} onClick={() => explainError(item)} className="btn btn-ghost">
                          {explaining[item.id] ? 'Explicando…' : 'Explicar com IA'}
                        </button>}
                        <button type="button" className="btn btn-tutor"
                          onClick={() => onOpenChat?.(buildQuestionContext(item, answers[item.id], { reveal: true }))}>Perguntar ao tutor</button>
                      </div>
                      {explanations[item.id] && <ExamExplanation text={explanations[item.id]} />}
                    </div>}
                  </details>
                ))}
                {showOnlyWrong && result.correctCount === result.total && <p className="text-sm text-muted">Você acertou todas as questões.</p>}
              </div>
            </section>

            <div className="flex justify-center gap-3 flex-wrap no-print">
              <button type="button" onClick={reset} className="btn btn-ghost"><RotateCcw className="w-4 h-4" /> {viewingHistory ? 'Voltar aos simulados' : 'Fazer outro simulado'}</button>
              <button type="button" onClick={() => window.print()} className="btn btn-primary">Salvar como PDF</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <QuestionImageDialog image={openImage} onClose={() => setOpenImage(null)} />
      {dialogAction && <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/65 p-4">
        <section ref={confirmDialog} role="dialog" aria-modal="true" aria-labelledby="confirm-exam-title" aria-describedby="confirm-exam-description"
          className="w-full max-w-md rounded-3xl border border-line bg-white p-6 text-gray-900 shadow-xl dark:bg-ink-900 dark:text-white">
          <h2 id="confirm-exam-title" className="font-display text-xl font-bold">{dialogAction === 'discard' ? 'Descartar simulado em andamento?' : 'Finalizar simulado?'}</h2>
          <p id="confirm-exam-description" className="mt-3 text-muted">
            {dialogAction === 'discard' ? 'As respostas desta tentativa serão apagadas.' :
              (unanswered === 1 ? 'Ainda há uma questão em branco.' : 'Ainda há ' + unanswered + ' questões em branco.') + ' Você pode voltar e responder antes de corrigir.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" ref={cancelFinish} className="btn btn-ghost" onClick={() => setDialogAction('')}>
              {dialogAction === 'discard' ? 'Manter rascunho' : 'Continuar respondendo'}
            </button>
            <button type="button" className="btn btn-primary" onClick={dialogAction === 'discard' ? discardExam : finish}>
              {dialogAction === 'discard' ? 'Descartar rascunho' : 'Finalizar mesmo assim'}
            </button>
          </div>
        </section>
      </div>}
    </main>
  )
}
