import React from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { Sparkles, Loader2, CheckCircle2, XCircle, RotateCcw, Star } from 'lucide-react'
import { toggleFavorite, isFavorite, updateFavoriteAnswer } from '../lib/favorites.js'
import { getReviewInterval, recordResult } from '../lib/spaced.js'
import { recordStudy, recordAnswer, getProgress, todayCount } from '../lib/progress.js'
import { askAI } from '../lib/ai.js'
import { generateVerifiedQuiz } from '../lib/quizGeneration.js'
import { loadTopicQuestions, studySubjects, topicsForSubject } from '../lib/studySession.js'
import { clearQuizDraft, missedQuestions, quizDraftKind, readQuizDrafts, reviewQuestions, saveQuizDraft } from '../lib/studyDraft.js'
import { useToast } from '../components/Toast.jsx'
import StudyPageHeader from '../components/StudyPageHeader.jsx'
import Skeleton from '../components/Skeleton.jsx'
import { dominantStudySubject, normalizeStudySubject, subjectIdentity } from '../lib/subjectIdentity.js'
import { QuestionImageDialog, QuestionImageNotice, QuestionOption, QuestionOptionZoom, QuestionSource, QuestionStem } from '../components/QuestionContent.jsx'
import { buildQuestionContext } from '../lib/questionContext.js'
import useModalFocus from '../lib/useModalFocus.js'

const AIResponse = React.lazy(() => import('../components/AIResponse.jsx'))
const STUDY_TARGETS = ['erros', 'treino', 'revisao', 'gerar']
const RESUME_ACTIONS = ['continuar', 'continuar-pratica', 'continuar-revisao']

function cancelExplanations(requests) {
  for (const request of requests.values()) request.abort()
  requests.clear()
}

function FormattedExplanation({ text }) {
  return <React.Suspense fallback={<p className="whitespace-pre-line text-sm">{text}</p>}>
    <AIResponse text={text} />
  </React.Suspense>
}

function QuizConfirmation({ prompt, onDismiss }) {
  const dialog = React.useRef(null)
  const cancel = React.useRef(null)
  useModalFocus(Boolean(prompt), dialog, cancel, onDismiss)
  if (!prompt) return null
  return createPortal(<div className="no-print fixed inset-0 z-[100] grid place-items-center bg-ink-950/75 p-4" onClick={onDismiss}>
    <section ref={dialog} role="alertdialog" aria-modal="true" aria-labelledby="quiz-confirm-title" aria-describedby="quiz-confirm-description"
      tabIndex={-1} onClick={(event) => event.stopPropagation()}
      className="glass-strong max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl p-5 sm:p-6">
      <h2 id="quiz-confirm-title" className="font-display text-xl font-bold">{prompt.title}</h2>
      <p id="quiz-confirm-description" className="mt-2 text-sm text-muted">{prompt.message}</p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button ref={cancel} type="button" onClick={() => { onDismiss(); prompt.onBack?.() }} className="btn btn-ghost !whitespace-normal">{prompt.backLabel || 'Voltar'}</button>
        <button type="button" onClick={() => { onDismiss(); prompt.onConfirm() }} className="btn btn-primary !whitespace-normal">{prompt.confirmLabel}</button>
      </div>
    </section>
  </div>, document.body)
}

const MODE_MOTION = {
  initial: { y: 12, opacity: 0 },
  animate: { y: 0, opacity: 1 },
  exit: { y: -6, opacity: 0, transition: { duration: 0.15 } },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
}
export default function Quiz({ onOpenChat }) {
  const { subject } = useParams()
  const { key: routeEntryKey } = useLocation()
  const [searchParams] = useSearchParams()
  const toast = useToast()
  const entryTopic = searchParams.get('topic')
  const entryArea = searchParams.get('materia')?.trim() || ''
  const [mode, setMode] = React.useState('config') // config | loading | quiz | result
  const [topic, setTopic] = React.useState((entryTopic || '').slice(0, 300))
  const routeSubject = studySubjects.find((name) => name.toLocaleLowerCase('pt-BR') === subject?.toLocaleLowerCase('pt-BR')) || 'Não classificada'
  const [discipline, setDiscipline] = React.useState(routeSubject)
  const activeIdentity = subjectIdentity[discipline]
  React.useEffect(() => { setDiscipline(routeSubject) }, [routeSubject])
  const examTopics = topicsForSubject(discipline)
  const [count, setCount] = React.useState(5)
  const [questions, setQuestions] = React.useState([])
  const [answers, setAnswers] = React.useState({})
  const [revealed, setRevealed] = React.useState({})
  const [current, setCurrent] = React.useState(0)
  const [result, setResult] = React.useState(null)
  const [error, setError] = React.useState('')
  const [loadingMsg, setLoadingMsg] = React.useState('')
  const [reviewing, setReviewing] = React.useState(false)
  const [explanations, setExplanations] = React.useState({})
  const [progress, setProgress] = React.useState(getProgress)
  const [sessionId, setSessionId] = React.useState('')
  const [drafts, setDrafts] = React.useState(readQuizDrafts)
  const [saveFailed, setSaveFailed] = React.useState(false)
  const [confirmation, setConfirmation] = React.useState(null)
  const [errorSubject, setErrorSubject] = React.useState(entryArea)
  const [zoom, setZoom] = React.useState(null)
  const [rated, setRated] = React.useState({})
  const [reviewBaselines, setReviewBaselines] = React.useState({})
  const study = searchParams.get('estudo') || (entryTopic ? 'gerar' : '')
  const questionStartedAt = React.useRef(Date.now())
  const acceptedAnswers = React.useRef({})
  const explanationRequests = React.useRef(new Map())
  const loadRequest = React.useRef(null)
  const resumedEntry = React.useRef(null)
  const questionPanel = React.useRef(null)
  const configReturnTarget = React.useRef(null)
  const correctionDetails = React.useRef(null)
  const newlyAnswered = React.useRef(null)
  const focusQuestion = React.useCallback((element) => {
    questionPanel.current = element
    element?.focus()
  }, [])
  const focusOutcome = React.useCallback((element) => {
    if (!element || newlyAnswered.current !== Number(element.dataset.questionId)) return
    newlyAnswered.current = null
    const { top, bottom } = element.getBoundingClientRect()
    if (top < 80 || bottom > window.innerHeight) element.scrollIntoView({ block: 'center' })
    element.focus({ preventScroll: true })
  }, [])
  const focusResult = React.useCallback((element) => { element?.focus() }, [])
  const setConfigPanel = React.useCallback((config) => {
    if (!config) return
    if (configReturnTarget.current) {
      const target = config.querySelector(`[data-draft-kind="${configReturnTarget.current}"]`)
      configReturnTarget.current = null
      if (target) { target.focus(); return }
    }
    if (!STUDY_TARGETS.includes(study)) return
    const target = config.querySelector(`[data-study="${study}"]`)
    const destination = target || config.querySelector('[data-study="treino"]')
    const disclosure = destination?.closest('details')
    if (disclosure) disclosure.open = true
    destination?.focus()
  }, [study])
  React.useEffect(() => () => {
    cancelExplanations(explanationRequests.current)
    loadRequest.current?.abort()
    loadRequest.current = null
  }, [])
  React.useEffect(() => {
    if (entryTopic !== null) setTopic(entryTopic.slice(0, 300))
  }, [entryTopic])
  React.useEffect(() => { setErrorSubject(entryArea) }, [entryArea])
  const [, refreshFavorite] = React.useState(0)

  const explainAnswer = async (item, selected = acceptedAnswers.current[item.id]) => {
    if (explanationRequests.current.has(item.id)) return
    const request = new AbortController()
    explanationRequests.current.set(item.id, request)
    setExplanations((previous) => ({ ...previous, [item.id]: { pending: true } }))
    try {
      const text = await askAI([
        { role: 'system', content: 'Você é tutor do ENEM. Resolva a questão antes de explicar o raciocínio e comentar a escolha do aluno. Se o gabarito parecer inconsistente ou faltarem dados, informe a limitação. Você recebe apenas texto. Se uma figura for necessária, peça ao aluno que a descreva. Use passos curtos e confira as contas. Coloque fórmulas entre $...$ ou $$...$$.' },
        { role: 'user', content: buildQuestionContext(item, selected, { reveal: true }) }
      ], { max_tokens: 800, temperature: 0.3, signal: request.signal })
      if (explanationRequests.current.get(item.id) === request) {
        setExplanations((previous) => ({ ...previous, [item.id]: { text } }))
      }
    } catch (error) {
      if (explanationRequests.current.get(item.id) === request) {
        setExplanations((previous) => ({ ...previous, [item.id]: { error: error.message } }))
      }
    } finally {
      if (explanationRequests.current.get(item.id) === request) explanationRequests.current.delete(item.id)
    }
  }

  const beginSession = React.useCallback((items, restored = {}) => {
    const previousAnswers = restored.answers || {}
    cancelExplanations(explanationRequests.current)
    acceptedAnswers.current = previousAnswers
    setQuestions(items)
    setAnswers(previousAnswers)
    setRevealed(restored.revealed || {})
    setExplanations({})
    setRated(restored.rated || {})
    setReviewBaselines(restored.reviewBaselines || {})
    setCurrent(restored.current || 0)
    setResult(null)
    setReviewing(Boolean(restored.reviewing))
    setSessionId(restored.sessionId || crypto.randomUUID())
    setError('')
    setSaveFailed(false)
    setMode('quiz')
  }, [])

  const resumeDraft = React.useCallback((draft) => {
    loadRequest.current?.abort()
    loadRequest.current = null
    setTopic(draft.topic || '')
    setDiscipline(draft.discipline || 'Não classificada')
    beginSession(draft.questions, draft)
  }, [beginSession])

  React.useEffect(() => {
    if (resumedEntry.current === routeEntryKey) return
    resumedEntry.current = routeEntryKey
    if (!RESUME_ACTIONS.includes(study)) return
    const draft = study === 'continuar-pratica' ? drafts.practice : study === 'continuar-revisao' ? drafts.review : drafts.practice || drafts.review
    if (draft && (mode !== 'quiz' || draft.sessionId !== sessionId)) resumeDraft(draft)
  }, [study, routeEntryKey, drafts, mode, sessionId, resumeDraft])

  const confirmReplacement = (kind, start) => {
    const existing = drafts[kind]
    if (!existing) { start(); return }
    const review = kind === 'review'
    setConfirmation({
      title: review ? 'Substituir a revisão salva?' : 'Substituir o treino salvo?',
      message: review
        ? 'Você tem uma revisão em andamento. Iniciar outra revisão substitui esse rascunho.'
        : 'Você tem um treino em andamento. Iniciar outro treino substitui esse rascunho.',
      backLabel: 'Manter rascunho',
      confirmLabel: review ? 'Iniciar outra revisão' : 'Iniciar outro treino',
      onConfirm: start
    })
  }

  const generate = (event) => {
    event.preventDefault()
    const t = topic.trim()
    if (!t) {
      setError('Informe um assunto.')
      return
    }
    if (t.length > 300) {
      setError('Use até 300 caracteres para descrever o assunto.')
      return
    }
    confirmReplacement('practice', () => generateQuiz(t))
  }

  const generateQuiz = async (t) => {
    if (loadRequest.current) return
    const request = new AbortController()
    loadRequest.current = request
    setError('')
    setLoadingMsg('Gerando questões com IA…')
    setMode('loading')
    try {
      const verified = await generateVerifiedQuiz(t, count, (status) => {
        if (loadRequest.current === request) setLoadingMsg(status)
      }, { signal: request.signal })
      if (loadRequest.current !== request) return
      if (verified.length < count) {
        toast(`Foi possível confirmar ${verified.length} de ${count} questões na conferência por IA.`, 'info')
      } else {
        toast('Questões geradas com sucesso!', 'success')
      }
      let identifiedSubject = dominantStudySubject(verified)
      if (!identifiedSubject) {
        setLoadingMsg('Identificando a matéria do assunto…')
        try {
          const classification = await askAI([
            { role: 'system', content: 'Classifique o assunto informado em uma única matéria do ENEM: Matemática, Física, Química, Biologia, História, Geografia, Filosofia, Sociologia ou Português. Responda somente JSON no formato {"subject":"História"}.' },
            { role: 'user', content: t }
          ], { temperature: 0, max_tokens: 60, format: 'json', signal: request.signal })
          identifiedSubject = normalizeStudySubject(JSON.parse(classification).subject)
        } catch {
          // A classificação é auxiliar; as questões verificadas continuam disponíveis.
        }
      }
      if (loadRequest.current !== request) return
      setDiscipline(identifiedSubject || 'Não classificada')
      beginSession(verified.map((item) => ({ ...item, subject: identifiedSubject || undefined })))
    } catch (e) {
      if (loadRequest.current !== request) return
      setError(e.message || 'Erro ao gerar questões.')
      toast(e.message || 'Erro ao gerar questões.', 'error')
      setMode('config')
    } finally {
      if (loadRequest.current === request) loadRequest.current = null
    }
  }

  const startStudy = (items, isReview) => {
    if (!items.length) return
    const questions = items.map((item, index) => ({ ...item, subject: item.subject || (item.source === 'simulado' ? item.topic : undefined), reviewId: item.reviewId || item.id, id: index + 1 }))
    if (isReview) confirmReplacement('review', () => beginSession(questions, { reviewing: true }))
    else beginSession(questions)
  }

  const startTopic = async (examTopic) => {
    if (loadRequest.current) return
    const request = new AbortController()
    loadRequest.current = request
    setError('')
    setLoadingMsg('Buscando questões reais do ENEM...')
    setMode('loading')
    try {
      const questions = await loadTopicQuestions(examTopic, { signal: request.signal })
      if (loadRequest.current !== request) return
      if (questions.length < examTopic.count) toast(`${questions.length} de ${examTopic.count} questões disponíveis. O treino vai começar com as que carregaram.`, 'info')
      startStudy(questions, false)
    } catch (error) {
      if (loadRequest.current !== request) return
      setError(error.message || 'Não foi possível carregar o treino.')
      setMode('config')
    } finally {
      if (loadRequest.current === request) loadRequest.current = null
    }
  }

  const storedQuestion = (item) => {
    const { reviewId, ...details } = item
    const id = reviewId || `quiz-${sessionId}-${item.id}`
    return { ...details, id, topic: item.topic || topic, subject: item.subject || discipline, source: item.source || 'quiz' }
  }

  const handleAnswer = (item, index) => {
    if (mode !== 'quiz' || Object.hasOwn(acceptedAnswers.current, item.id)) return
    acceptedAnswers.current = { ...acceptedAnswers.current, [item.id]: index }
    setAnswers(acceptedAnswers.current)
    setRevealed((previous) => ({ ...previous, [item.id]: true }))
    const stored = storedQuestion(item)
    const correct = index === item.correct
    const priorInterval = getReviewInterval(stored.id)
    newlyAnswered.current = item.id
    setReviewBaselines((previous) => ({ ...previous, [item.id]: priorInterval }))
    updateFavoriteAnswer(stored.id, index)
    recordResult(stored, correct, undefined, { priorInterval, attemptId: `${sessionId}:${item.id}` })
    recordAnswer({ subject: stored.subject, correct, source: reviewing ? 'revisão' : 'prática', durationMs: Date.now() - questionStartedAt.current })
    setProgress(recordStudy())
  }

  const finish = () => {
    const submitted = acceptedAnswers.current
    const correctCount = questions.filter((item) => submitted[item.id] === item.correct).length
    const answered = Object.keys(submitted).length
    setResult({ correctCount, total: questions.length, answered })
    const kind = quizDraftKind({ reviewing })
    clearQuizDraft(kind, sessionId)
    setDrafts(readQuizDrafts())
    setMode('result')
  }

  const requestFinish = () => {
    const pending = questions.length - Object.keys(acceptedAnswers.current).length
    if (!pending) { finish(); return }
    const firstBlank = questions.findIndex((item) => !Object.hasOwn(acceptedAnswers.current, item.id))
    setConfirmation({
      title: 'Finalizar o treino?',
      message: pending === 1 ? 'Ainda há uma questão em branco.' : `Ainda há ${pending} questões em branco.`,
      backLabel: pending === 1 ? 'Responder questão pendente' : 'Responder questões pendentes',
      confirmLabel: 'Finalizar mesmo assim',
      onBack: () => {
        setCurrent(firstBlank)
        requestAnimationFrame(() => questionPanel.current?.focus())
      },
      onConfirm: finish
    })
  }

  const reset = () => {
    cancelExplanations(explanationRequests.current)
    acceptedAnswers.current = {}
    setQuestions([])
    setAnswers({})
    setRevealed({})
    setCurrent(0)
    setResult(null)
    setReviewing(false)
    setMode('config')
  }

  const q = questions[current]
  const favorite = mode === 'quiz' && q ? isFavorite(storedQuestion(q).id) : false
  const toReview = mode === 'result' ? questions.filter((item) => Object.hasOwn(answers, item.id) && answers[item.id] !== item.correct) : []
  const unanswered = mode === 'result' ? questions.filter((item) => !Object.hasOwn(answers, item.id)) : []
  const due = mode === 'config' ? reviewQuestions() : []
  const missed = mode === 'config' ? missedQuestions() : []
  const subjectOf = (item) => item.subject || item.area || (item.source === 'simulado' ? item.topic : null) || 'Não classificada'
  const visibleMissed = missed.filter((item) => !errorSubject || subjectOf(item) === errorSubject || item.area === errorSubject)
  const missedSubjects = [...new Set([...missed.map(subjectOf), entryArea].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  React.useEffect(() => { questionStartedAt.current = Date.now() }, [current, mode])
  const snapshot = React.useMemo(() => ({ questions, answers, revealed, current, topic, discipline, sessionId, reviewing, rated, reviewBaselines }),
    [questions, answers, revealed, current, topic, discipline, sessionId, reviewing, rated, reviewBaselines])
  const persistDraft = React.useCallback((draft) => {
    const saved = saveQuizDraft(draft)
    setSaveFailed(!saved)
    if (saved) {
      const kind = quizDraftKind(draft)
      setDrafts((previous) => previous[kind] === draft ? previous : { ...previous, [kind]: draft })
    }
    return saved
  }, [])
  React.useEffect(() => {
    if (mode === 'quiz' && snapshot.questions.length) persistDraft(snapshot)
  }, [mode, snapshot, persistDraft])

  const handleShortcut = (event) => {
    if (event.defaultPrevented || event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.('button, a, input, textarea, select, [contenteditable], [role="dialog"]') ||
        document.querySelector('[aria-modal="true"]')) return
    if (/^[1-5]$/.test(event.key) && Number(event.key) <= q.opts.length) {
      event.preventDefault()
      handleAnswer(q, Number(event.key) - 1)
    } else if (event.key === 'ArrowRight' && current < questions.length - 1) {
      event.preventDefault()
      setCurrent(current + 1)
    } else if (event.key === 'ArrowLeft' && current > 0) {
      event.preventDefault()
      setCurrent(current - 1)
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-28 sm:px-6">
      <div className={activeIdentity ? `practice-subject-header subject-card--${activeIdentity.tone}` : ''}>
        {activeIdentity && <span className="practice-subject-mark" aria-hidden="true">{activeIdentity.mark}</span>}
        <StudyPageHeader description={activeIdentity ? examTopics.length ? `Questões oficiais, correção comentada e revisão de ${discipline}.` : `Gere questões para praticar ${discipline} e revisar seus erros.` : 'Digite o assunto que você quer estudar e gere questões para praticar.'}>
          {activeIdentity ? discipline : <>Prática para o <span className="text-gradient">ENEM</span></>}
        </StudyPageHeader>
      </div>

      <AnimatePresence mode="wait">
        {mode === 'config' && (
          <motion.div key="config" ref={setConfigPanel} {...MODE_MOTION} className="space-y-5">
            {error && <p role="alert" className="rounded-xl border border-rose-400/40 p-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
            <section className="study-card" aria-labelledby="quiz-generator-title">
              <h2 id="quiz-generator-title" className="font-display text-xl font-bold">Pratique o assunto que quiser</h2>
              <form onSubmit={generate} className="mt-3 space-y-4">
                <div>
                  <label htmlFor="quiz-topic" className="block text-sm text-gray-600 dark:text-white/60 mb-2">Assunto</label>
                  <input
                    id="quiz-topic"
                    data-study="gerar"
                    value={topic}
                    maxLength={300}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="Ex. Fotossíntese"
                    className="glass w-full scroll-mt-28 rounded-xl bg-transparent px-4 py-3"
                  />
                </div>
                <div>
                  <label htmlFor="quiz-count" className="block text-sm text-gray-600 dark:text-white/60 mb-2">Quantidade de questões</label>
                  <select id="quiz-count" value={count} onChange={(e) => setCount(Number(e.target.value))}
                    className="glass rounded-xl bg-transparent px-4 py-3">
                    {Array.from({ length: 15 }, (_, index) => index + 1).map((size) => (
                      <option key={size} value={size}>{size}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn btn-primary w-full sm:w-auto">
                  <Sparkles className="h-4 w-4" /> Gerar questões
                </button>
                <p className="text-sm text-muted">As questões são geradas por IA e podem conter erros.</p>
              </form>
            </section>
            <section aria-label="Outras opções de estudo" className="space-y-5">
              {Object.entries(drafts).map(([kind, draft]) => draft && (
                <div key={kind} className="study-card study-card-action">
                  <h2 className="font-display text-lg font-bold">{kind === 'review' ? 'Revisão em andamento' : 'Treino em andamento'}</h2>
                  <p className="mt-1 text-sm text-muted">{Object.keys(draft.revealed).length} de {draft.questions.length} questões respondidas.</p>
                  <button type="button" data-draft-kind={kind} onClick={() => resumeDraft(draft)} className="btn btn-primary mt-3 w-full sm:w-auto">
                    {kind === 'review' ? 'Continuar revisão' : 'Continuar quiz'}
                  </button>
                </div>
              ))}
              {due.length > 0 && <button data-study="revisao" onClick={() => startStudy(due, true)} className="btn btn-ghost">
                Revisar {due.length} {due.length === 1 ? 'questão pendente' : 'questões pendentes'}
              </button>}
              <div className="study-card">
                <h2 data-study="treino" tabIndex={-1} className="scroll-mt-28 font-display text-xl font-bold">{examTopics.length || discipline === 'Não classificada' ? 'Questões oficiais do ENEM' : 'Outras matérias'}</h2>
                <label htmlFor="quiz-discipline" className="mb-2 mt-4 block text-sm font-medium">Matéria da prática</label>
                <select id="quiz-discipline" value={studySubjects.includes(discipline) ? discipline : 'Não classificada'} onChange={(e) => setDiscipline(e.target.value)} className="glass w-full rounded-xl bg-transparent px-4 py-3 sm:w-auto">
                  {['Não classificada', ...studySubjects].map((name) => <option key={name} value={name}>{name === 'Não classificada' ? 'Escolha uma matéria' : name}</option>)}
                </select>
                {!examTopics.length && studySubjects.includes(discipline) && <p className="mt-4 text-sm text-muted">Ainda não há uma seleção de questões oficiais de {discipline} nesta área. Use o gerador acima para praticar essa matéria.</p>}
                {examTopics.length > 0 && <p className="mt-4 text-sm font-medium">Assunto do treino</p>}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {examTopics.map((item) => <button key={item.name} onClick={() => confirmReplacement('practice', () => startTopic(item))}
                    className="btn btn-ghost min-w-0 !justify-start !whitespace-normal text-left [overflow-wrap:anywhere]">{item.name} · {item.count} questões</button>)}
                </div>
              </div>
              <details className="study-card" open={study === 'erros' || undefined}>
                <summary data-study="erros" className="cursor-pointer rounded-lg font-display text-lg font-semibold">
                  Caderno de erros
                  {missed.length > 0 && <span className="ml-2 text-sm font-normal text-muted">({missed.length})</span>}
                </summary>
                <div className="mt-3">
                  {missed.length === 0 ? <p className="mt-1 text-sm text-muted">As questões que você errar aparecerão aqui.</p> : <>
                    <label className="mt-2 inline-flex items-center gap-2 text-sm">
                      Matéria
                      <select value={errorSubject} onChange={(event) => setErrorSubject(event.target.value)} className="glass rounded-lg px-2 py-1 bg-transparent">
                        <option value="">Todas</option>
                        {missedSubjects.map((name) => <option key={name}>{name}</option>)}
                      </select>
                    </label>
                    <button disabled={!visibleMissed.length} onClick={() => startStudy(visibleMissed, true)} className="btn btn-ghost ml-2">
                      Refazer erros ({visibleMissed.length})
                    </button>
                    {!visibleMissed.length && <p className="mt-2 text-sm text-muted">Nenhuma questão errada nesta matéria.</p>}
                    <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                      {visibleMissed.map((item) => <li key={item.id}>
                        <button onClick={() => startStudy([item], true)} className="text-left text-sm hover:underline">
                          {item.q?.trim() ? item.q.trim().slice(0, 120) + (item.q.trim().length > 120 ? '…' : '') : 'Questão ilustrada'} · {subjectOf(item)}
                        </button>
                      </li>)}
                    </ul>
                  </>}
                </div>
              </details>
            </section>
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm text-muted">
              <span>Meta de hoje · {todayCount(progress)} de {progress.goal} questões</span>
              <Link to="/progresso" className="rounded text-accent underline underline-offset-2">Ver progresso</Link>
            </div>
          </motion.div>
        )}

        {mode === 'loading' && (
          <motion.div key="loading" {...MODE_MOTION} className="glass rounded-3xl p-8 text-center sm:p-12">
            <p role="status" className="text-gray-600 dark:text-white/70">{loadingMsg}</p>
            <div aria-hidden="true" className="mt-6 space-y-4 text-left">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-14 w-full" count={3} />
            </div>
            <button type="button" onClick={() => {
              loadRequest.current?.abort()
              loadRequest.current = null
              setMode('config')
            }} className="btn btn-ghost mt-4">Voltar à prática</button>
          </motion.div>
        )}

        {mode === 'quiz' && q && (
          <motion.article key={current} ref={focusQuestion} tabIndex={0} aria-label="Questão atual" aria-describedby="quiz-shortcuts"
            onKeyDown={handleShortcut} {...MODE_MOTION} className="study-card scroll-mt-24">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Questão {current + 1} de {questions.length}</p>
                <QuestionSource question={q} className="break-words text-xs text-muted" />
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    toggleFavorite({ ...storedQuestion(q), userAnswer: answers[q.id] })
                    refreshFavorite((value) => value + 1)
                  }}
                  className={`rounded-lg p-2.5 transition-colors ${favorite ? 'text-yellow-600 dark:text-yellow-400' : 'text-muted hover:text-fg'}`}
                  title="Favoritar"
                  aria-label={favorite ? 'Remover das favoritas' : 'Adicionar às favoritas'}
                >
                  <Star className="w-4 h-4" fill={favorite ? 'currentColor' : 'none'} />
                </button>
                <div className="text-xs text-gray-500 dark:text-white/50">{Object.keys(revealed).length} {Object.keys(revealed).length === 1 ? 'respondida' : 'respondidas'}</div>
              </div>
            </div>
            <div className="mb-5 h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-label="Questões respondidas" aria-valuenow={Object.keys(revealed).length} aria-valuemin={0} aria-valuemax={questions.length}>
              <div className="bar-smooth h-full bg-neon-cyan" style={{ transform: `scaleX(${Object.keys(revealed).length / questions.length})` }} />
            </div>
            <div className="mb-6 flex flex-wrap gap-2" aria-label="Navegação das questões">
              {questions.map((item, index) => <button key={item.id} onClick={() => setCurrent(index)} aria-label={`Ir para questão ${index + 1}${revealed[item.id] ? ', respondida' : ''}`}
                aria-current={index === current ? 'step' : undefined}
                className={`h-11 w-11 rounded-lg text-sm font-semibold sm:h-9 sm:w-9 ${index === current ? 'bg-neon-cyan text-ink-950' : revealed[item.id] ? 'bg-emerald-500/20 text-emerald-500' : 'glass hover:bg-white/10'}`}>{index + 1}</button>)}
            </div>
            <p id="quiz-shortcuts" className="sr-only">Com o painel da questão em foco, use 1 a 5 para responder e as setas para navegar.</p>
            <h2 className="sr-only">Enunciado</h2>
            <QuestionStem question={q} onZoom={setZoom} className="mb-6 text-base leading-relaxed sm:text-lg" />

            <div className="space-y-3 mb-6">
              {q.opts.map((_, i) => {
                const selected = answers[q.id] === i
                const isCorrect = i === q.correct
                const show = revealed[q.id]
                let cls = 'glass hover:bg-white/10'
                if (show) {
                  // A alternativa marcada pelo aluno deve sempre indicar o resultado.
                  // A correta só fica verde quando foi a escolhida pelo aluno.
                  if (selected && !isCorrect) cls = 'bg-rose-500/20 border-rose-400/60'
                  else if (isCorrect && selected) cls = 'bg-emerald-500/20 border-emerald-400/60'
                  else if (isCorrect) cls = 'bg-neon-cyan/10 border-neon-cyan/50'
                  else cls = 'glass opacity-50'
                } else if (selected) {
                  cls = 'bg-neon-cyan/20 border-neon-cyan/60'
                }
                return <div key={i}>
                  <button
                    onClick={() => handleAnswer(q, i)}
                    disabled={!!show}
                    data-selected={selected || undefined}
                    data-incorrect={show && selected && !isCorrect || undefined}
                    className={`answer-choice w-full rounded-2xl border px-3 py-3 text-left disabled:cursor-default sm:px-5 sm:py-4 ${cls}`}
                  >
                    <span className="flex min-w-0 items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-sm font-bold shrink-0">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <QuestionOption question={q} index={i} className="flex-1 text-sm" />
                    </span>
                  </button>
                  <QuestionOptionZoom question={q} index={i} onZoom={setZoom} />
                  {show && selected && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line px-3 py-2 text-sm">
                    <p ref={focusOutcome} tabIndex={-1} role="status" data-question-id={q.id} className="inline-flex flex-wrap items-center gap-1.5 rounded-sm font-semibold">
                      {isCorrect ? <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" /> :
                        <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />}
                      <span>{isCorrect ? 'Correto!' : 'Resposta incorreta'}</span>
                      {!isCorrect && <span className="font-normal">Gabarito: {String.fromCharCode(65 + q.correct)}</span>}
                    </p>
                    <button type="button" onClick={() => {
                      correctionDetails.current?.scrollIntoView({ block: 'start' })
                      correctionDetails.current?.focus({ preventScroll: true })
                    }} className="min-h-8 text-left text-accent underline underline-offset-2">
                      Ver explicação e revisão
                    </button>
                  </div>}
                </div>
              })}
            </div>
            {!revealed[q.id] && <button type="button" onClick={() => onOpenChat?.(buildQuestionContext(q))} className="btn btn-tutor mb-4"><Sparkles className="h-4 w-4" aria-hidden="true" />Pedir uma dica ao tutor</button>}
            <QuestionImageNotice question={q} className="mb-4" />

            <AnimatePresence>
              {revealed[q.id] && (
                <motion.section
                  ref={correctionDetails} tabIndex={-1} aria-labelledby="quiz-correction-title"
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  className={`answer-feedback rounded-2xl p-5 border mb-6 scroll-mt-28 ${
                    answers[q.id] === q.correct
                      ? 'bg-emerald-500/15 border-emerald-400/40'
                      : 'bg-rose-500/15 border-rose-400/40'
                  }`}
                >
                  <h2 id="quiz-correction-title" className="mb-2 font-display font-bold">Explicação e revisão</h2>
                  {q.explain && <FormattedExplanation text={q.explain} />}
                    <div className="mt-3 space-y-2">
                      {explanations[q.id]?.pending && <p role="status" className="text-sm text-muted">A IA está preparando a explicação…</p>}
                      {explanations[q.id]?.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{explanations[q.id].error}</p>}
                      {explanations[q.id]?.text && <FormattedExplanation text={explanations[q.id].text} />}
                      {!explanations[q.id]?.pending && !explanations[q.id]?.text && (!q.explain || answers[q.id] !== q.correct) &&
                        <button type="button" onClick={() => explainAnswer(q)} className="btn btn-ghost !whitespace-normal text-left">
                          {explanations[q.id]?.error ? 'Tentar novamente' : answers[q.id] === q.correct ? 'Ver raciocínio com IA' : 'Gerar explicação personalizada'}
                        </button>}
                    </div>
                    <button type="button" onClick={() => onOpenChat?.(buildQuestionContext(q, answers[q.id]))} className="btn btn-tutor mt-3 !whitespace-normal text-left"><Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />Perguntar ao tutor sobre esta questão</button>
                    <div className="mt-4 flex flex-wrap gap-2" aria-label="Definir intervalo de revisão">
                      <span className="w-full text-xs text-gray-500 dark:text-white/60">Como foi para lembrar?</span>
                      {[['again', 'Não lembrei'], ['hard', 'Difícil'], ['good', 'Bom'], ['easy', 'Fácil']].map(([rating, label]) => <button key={rating} type="button" onClick={() => {
                        if (rated[q.id] === rating) return
                        const saved = recordResult(storedQuestion(q), answers[q.id] === q.correct, rating, {
                          priorInterval: reviewBaselines[q.id] ?? 0,
                          attemptId: `${sessionId}:${q.id}`,
                          amend: true
                        })
                        if (!saved) { toast('Não foi possível atualizar a avaliação desta tentativa.', 'error'); return }
                        setRated((previous) => ({ ...previous, [q.id]: rating }))
                        toast(`Revisão ajustada: ${label.toLowerCase()}.`, 'success')
                      }} aria-pressed={rated[q.id] === rating} className="glass min-h-8 rounded-lg px-3 py-1.5 text-xs aria-pressed:border-neon-cyan">{label}</button>)}
                    </div>
                </motion.section>
              )}
            </AnimatePresence>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={() => setCurrent((c) => Math.max(0, c - 1))}
                disabled={current === 0}
                className="px-5 py-2.5 rounded-xl glass hover:bg-white/10 text-sm disabled:opacity-40"
              >
                Anterior
              </button>
              {current < questions.length - 1 ? (
                <button
                  onClick={() => setCurrent((c) => c + 1)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-neon-cyan to-neon-violet text-ink-950 font-semibold text-sm"
                >
                  Próxima →
                </button>
              ) : (
                <button
                  onClick={requestFinish}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-neon-cyan to-neon-violet text-ink-950 font-semibold text-sm"
                >
                  Finalizar
                </button>
              )}
            </div>
            {saveFailed && <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
              O navegador impediu salvar esta sessão. Suas respostas desta tentativa estão disponíveis nesta aba.
            </p>}
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
              <button type="button" onClick={() => {
                if (!persistDraft(snapshot)) return
                configReturnTarget.current = quizDraftKind(snapshot)
                setMode('config')
              }} className="min-h-8 text-sm text-accent underline underline-offset-2">Sair e salvar para depois</button>
              {saveFailed && <button type="button" onClick={() => setConfirmation({
                title: 'Sair sem salvar?',
                message: 'As alterações desta tentativa que não foram salvas serão perdidas.',
                backLabel: 'Continuar agora',
                confirmLabel: 'Sair sem salvar',
                onConfirm: () => { setSaveFailed(false); setMode('config') }
              })} className="min-h-8 text-sm text-rose-700 underline underline-offset-2 dark:text-rose-300">Sair sem salvar</button>}
            </div>
          </motion.article>
        )}

        {mode === 'result' && result && (
          <motion.div key="result" {...MODE_MOTION} className="space-y-6">
            <div className="glass no-print rounded-3xl p-6 text-center sm:p-8">
              <h2 ref={focusResult} tabIndex={-1} className="mb-3 scroll-mt-28 font-display text-xl font-semibold">Resultado da prática</h2>
              <div className="font-display text-6xl font-bold text-gradient mb-2">
                {result.correctCount}/{result.total}
              </div>
              <p className="text-gray-600 dark:text-white/60 mb-2">Acertos</p>
              <p className="text-sm text-gray-500 dark:text-white/50">
                {Math.round((result.correctCount / result.total) * 100)}% de aproveitamento
              </p>
              <p className="mt-2 text-sm text-muted">{result.answered} respondidas · {result.total - result.answered} em branco</p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                {toReview.length > 0 && <button onClick={() => startStudy(toReview.map(storedQuestion), true)} className="btn btn-primary">Refazer questões erradas</button>}
                {unanswered.length > 0 && <button onClick={() => startStudy(unanswered.map(storedQuestion), reviewing)} className="btn btn-ghost">
                  {unanswered.length === 1 ? 'Responder questão em branco' : 'Responder questões em branco'}
                </button>}
                <Link to="/progresso" className="btn btn-ghost">Ver meu progresso</Link>
              </div>
            </div>
            <div className="print-only">
              <h2>StudyHub · Questões e respostas</h2>
              <p>{result.correctCount} de {result.total} acertos · {result.total - result.answered} em branco</p>
              {questions.map((item, index) => <div key={item.id} className="print-question">
                <h3>{index + 1}. <QuestionSource question={item} /></h3>
                <QuestionStem question={item} print className="mt-2" />
                <ol className="my-2 ml-6 list-[upper-alpha]">
                  {item.opts.map((_, i) => <li key={i}><QuestionOption question={item} index={i} print /></li>)}
                </ol>
                <p>Sua resposta: {answers[item.id] === undefined ? 'Em branco' : String.fromCharCode(65 + answers[item.id])} · Gabarito: {String.fromCharCode(65 + item.correct)}</p>
                {(explanations[item.id]?.text || item.explain) && <FormattedExplanation text={explanations[item.id]?.text || item.explain} />}
              </div>)}
            </div>

            {toReview.length > 0 && (
              <div className="glass no-print rounded-3xl p-4 sm:p-8">
                <h2 className="mb-4 font-display text-xl font-bold">Questões que você errou</h2>
                <div className="space-y-4 max-h-[420px] overflow-y-auto scrollbar-thin pr-1">
                  {toReview.map((item) => (
                      <div key={item.id} className="rounded-xl bg-surface p-4">
                        <QuestionSource question={item} className="mb-2 text-xs text-muted" />
                        <QuestionStem question={item} onZoom={setZoom} className="mb-2 text-sm" />
                        <div className="mb-1 text-xs text-muted">
                          Sua resposta: {String.fromCharCode(65 + answers[item.id])} · Gabarito: {String.fromCharCode(65 + item.correct)}
                        </div>
                        {item.explain && <FormattedExplanation text={item.explain} />}
                        {explanations[item.id]?.text && <FormattedExplanation text={explanations[item.id].text} />}
                        <QuestionImageNotice question={item} className="mt-2" />
                        <button type="button" onClick={() => onOpenChat?.(buildQuestionContext(item, answers[item.id]))}
                          className="mt-2 min-h-8 text-left text-sm text-accent underline underline-offset-2">Perguntar ao tutor sobre esta questão</button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="no-print flex flex-wrap justify-center gap-3">
              <button onClick={reset} className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold glass hover:bg-white/10">
                <RotateCcw className="w-4 h-4" /> Novo quiz
              </button>
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold bg-gradient-to-r from-neon-cyan to-neon-violet text-ink-950 no-print">
                Salvar como PDF
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <QuestionImageDialog image={zoom} onClose={() => setZoom(null)} />
      <QuizConfirmation prompt={confirmation} onDismiss={() => setConfirmation(null)} />
    </main>
  )
}
