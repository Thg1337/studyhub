import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Sparkles, Loader2, CheckCircle2, XCircle, RotateCcw, Star } from 'lucide-react'
import { toggleFavorite, isFavorite, updateFavoriteAnswer } from '../lib/favorites.js'
import { recordResult } from '../lib/spaced.js'
import { recordStudy, recordAnswer, getProgress, getStreak, setDailyGoal, todayCount } from '../lib/progress.js'
import { askAI } from '../lib/ai.js'
import { generateVerifiedQuiz } from '../lib/quizGeneration.js'
import { DRAFT_KEY, loadTopicQuestions, missedQuestions, readQuizDraft, reviewQuestions, studySubjects, topicsForSubject } from '../lib/studySession.js'
import { useToast } from '../components/Toast.jsx'
import StudyPageHeader from '../components/StudyPageHeader.jsx'
import { QuestionImageDialog, QuestionImageNotice, QuestionOption, QuestionOptionZoom, QuestionSource, QuestionStem } from '../components/QuestionContent.jsx'
import { buildQuestionContext } from '../lib/questionContext.js'

const AIResponse = React.lazy(() => import('../components/AIResponse.jsx'))
const STUDY_TARGETS = ['erros', 'treino', 'continuar', 'revisao', 'gerar']

function cancelExplanations(requests) {
  for (const request of requests.values()) request.abort()
  requests.clear()
}

function FormattedExplanation({ text }) {
  return <React.Suspense fallback={<p className="whitespace-pre-line text-sm">{text}</p>}>
    <AIResponse text={text} />
  </React.Suspense>
}

const MODE_MOTION = {
  initial: { y: 6 },
  animate: { y: 0 },
  exit: { y: 0, transition: { duration: 0 } },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
}
export default function Quiz({ onOpenChat }) {
  const { subject } = useParams()
  const [searchParams] = useSearchParams()
  const toast = useToast()
  const entryTopic = searchParams.get('topic')
  const entryArea = searchParams.get('materia')?.trim() || ''
  const [mode, setMode] = React.useState('config') // config | loading | quiz | result
  const [topic, setTopic] = React.useState(entryTopic || (subject && !['Matemática', 'Geral'].includes(subject) ? subject : ''))
  const routeSubject = studySubjects.find((name) => name.toLocaleLowerCase('pt-BR') === subject?.toLocaleLowerCase('pt-BR')) || 'Não classificada'
  const [discipline, setDiscipline] = React.useState(routeSubject)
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
  const [draft, setDraft] = React.useState(readQuizDraft)
  const [errorSubject, setErrorSubject] = React.useState(entryArea)
  const [zoom, setZoom] = React.useState(null)
  const [rated, setRated] = React.useState({})
  const study = searchParams.get('estudo') || (entryTopic ? 'gerar' : '')
  const questionStartedAt = React.useRef(Date.now())
  const acceptedAnswers = React.useRef({})
  const explanationRequests = React.useRef(new Map())
  const loadRequest = React.useRef(null)
  const focusQuestion = React.useCallback((element) => { element?.focus() }, [])
  const focusFeedback = React.useCallback((element) => { element?.focus({ preventScroll: true }) }, [])
  const setConfigPanel = React.useCallback((config) => {
    if (!config || !STUDY_TARGETS.includes(study)) return
    const target = config.querySelector(`[data-study="${study}"]`)
    ;(target || config.querySelector('[data-study="treino"]'))?.focus()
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

  const beginSession = (items, restored = {}) => {
    const previousAnswers = restored.answers || {}
    cancelExplanations(explanationRequests.current)
    acceptedAnswers.current = previousAnswers
    setQuestions(items)
    setAnswers(previousAnswers)
    setRevealed(restored.revealed || {})
    setExplanations({})
    setRated(restored.rated || {})
    setCurrent(restored.current || 0)
    setResult(null)
    setReviewing(Boolean(restored.reviewing))
    setSessionId(restored.sessionId || crypto.randomUUID())
    setError('')
    setMode('quiz')
  }

  const generate = async (event) => {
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
      beginSession(verified)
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
    beginSession(questions, { reviewing: isReview })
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
    updateFavoriteAnswer(stored.id, index)
    recordResult(stored, correct)
    recordAnswer({ subject: stored.subject, correct, source: reviewing ? 'revisão' : 'prática', durationMs: Date.now() - questionStartedAt.current })
    setProgress(recordStudy())
  }

  const finish = () => {
    const submitted = acceptedAnswers.current
    const correctCount = questions.filter((item) => submitted[item.id] === item.correct).length
    const answered = Object.keys(submitted).length
    setResult({ correctCount, total: questions.length, answered })
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* armazenamento opcional */ }
    setDraft(null)
    setMode('result')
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
    try { localStorage.removeItem(DRAFT_KEY) } catch { /* armazenamento opcional */ }
    setDraft(null)
    setMode('config')
  }

  const q = questions[current]
  const favorite = mode === 'quiz' && q ? isFavorite(storedQuestion(q).id) : false
  const toReview = mode === 'result' ? questions.filter((item) => Object.hasOwn(answers, item.id) && answers[item.id] !== item.correct) : []
  const streak = mode === 'config' ? getStreak(progress) : 0
  const due = mode === 'config' ? reviewQuestions() : []
  const missed = mode === 'config' ? missedQuestions() : []
  const subjectOf = (item) => item.subject || item.area || (item.source === 'simulado' ? item.topic : null) || 'Não classificada'
  const visibleMissed = missed.filter((item) => !errorSubject || subjectOf(item) === errorSubject || item.area === errorSubject)
  const missedSubjects = [...new Set([...missed.map(subjectOf), entryArea].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  React.useEffect(() => { questionStartedAt.current = Date.now() }, [current, mode])
  React.useEffect(() => {
    if (mode !== 'quiz' || !questions.length) return
    const next = { questions, answers, revealed, current, topic, discipline, sessionId, reviewing, rated }
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(next)); setDraft(next) } catch { /* rascunho opcional */ }
  }, [mode, questions, answers, revealed, current, topic, discipline, sessionId, reviewing, rated])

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
      <StudyPageHeader description="Resolva questões oficiais por assunto, retome seus erros ou gere exercícios com IA.">
        Prática para o <span className="text-gradient">ENEM</span>
      </StudyPageHeader>

      <AnimatePresence mode="wait">
        {mode === 'config' && (
          <motion.div key="config" ref={setConfigPanel} {...MODE_MOTION} className="space-y-5">
            {error && <p role="alert" className="rounded-xl border border-rose-400/40 p-3 text-sm text-rose-700 dark:text-rose-300">{error}</p>}
            <section aria-label="Opções de estudo" className="space-y-5">
              {draft && (
                <div className="study-card study-card-action">
                  <h2 className="font-display text-lg font-bold">Retome seu treino</h2>
                  <p className="text-sm text-muted">{Object.keys(draft.revealed).length} de {draft.questions.length} questões respondidas.</p>
                  <button onClick={() => {
                    setTopic(draft.topic || '')
                    setDiscipline(draft.discipline || 'Não classificada')
                    beginSession(draft.questions, draft)
                  }} data-study="continuar" className="btn btn-primary mt-2">Continuar quiz</button>
                </div>
              )}
              {due.length > 0 && <button data-study="revisao" onClick={() => startStudy(due, true)} className="btn btn-ghost">
                Revisar {due.length} {due.length === 1 ? 'questão pendente' : 'questões pendentes'}
              </button>}
              <div className="study-card">
                <h2 data-study="treino" tabIndex={-1} className="scroll-mt-28 font-display text-xl font-bold">Questões oficiais por assunto</h2>
                <label htmlFor="quiz-discipline" className="mt-3 mb-2 block text-sm text-muted">Matéria da prática</label>
                <select id="quiz-discipline" value={studySubjects.includes(discipline) ? discipline : 'Não classificada'} onChange={(e) => setDiscipline(e.target.value)} className="glass max-w-full rounded-xl bg-transparent px-4 py-3">
                  {['Não classificada', ...studySubjects].map((name) => <option key={name} value={name}>{name === 'Não classificada' ? 'Escolha uma matéria' : name}</option>)}
                </select>
                <p className="mt-3 text-sm text-muted">{examTopics.length ? `Treinos de ${discipline}` : 'Escolha uma matéria para ver os treinos disponíveis.'}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {examTopics.map((item) => <button key={item.name} onClick={() => startTopic(item)} className="btn btn-ghost min-w-0 !justify-start !whitespace-normal text-left [overflow-wrap:anywhere]">{item.name} · {item.count} questões</button>)}
                </div>
              </div>
              <div className="study-card">
                <h2 data-study="erros" tabIndex={-1} className="font-display text-xl font-bold">Caderno de erros</h2>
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
            </section>
            <form onSubmit={generate} className="glass space-y-4 rounded-2xl p-4 sm:p-6">
            <h2 className="font-display text-xl font-bold">Gerar exercícios com IA</h2>
            <p className="text-sm text-muted">As questões são criadas e conferidas por IA. Use o tutor para discutir explicações ou possíveis erros.</p>
            <div>
              <label htmlFor="quiz-topic" className="block text-sm text-gray-600 dark:text-white/60 mb-2">Assunto</label>
              <input
                id="quiz-topic"
                data-study="gerar"
                value={topic}
                maxLength={300}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ex: Fotossíntese, Revolução Francesa, Equações do 2º grau..."
                className="glass w-full scroll-mt-28 rounded-xl bg-transparent px-4 py-3"
              />
            </div>
            <div>
              <label htmlFor="quiz-count" className="block text-sm text-gray-600 dark:text-white/60 mb-2">Quantidade de questões</label>
              <div className="flex items-center gap-3 flex-wrap">
                <input
                  id="quiz-count" type="number"
                  min={1}
                  max={15}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(15, Math.trunc(Number(e.target.value)) || 1)))}
                  className="w-24 glass rounded-xl px-4 py-3 bg-transparent outline-none"
                />
                <div className="flex gap-2 flex-wrap">
                  {[3, 5, 8, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCount(n)}
                      aria-pressed={count === n}
                      className="min-h-9 min-w-9 px-3 py-2 rounded-xl text-xs glass hover:bg-white/10"
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button type="submit" className="btn btn-primary">
              <Sparkles className="h-4 w-4" /> Gerar questões
            </button>
            </form>
            <div className="study-card study-card-metric space-y-2">
              <div className="font-semibold">Meta diária · {todayCount(progress)}/{progress.goal} {progress.goal === 1 ? 'questão' : 'questões'} · 🔥 {streak} {streak === 1 ? 'dia' : 'dias'}</div>
              <label className="text-sm">Questões por dia <input aria-label="Meta diária de questões" type="number" min="1" max="200" value={progress.goal} onChange={(e) => setProgress(setDailyGoal(e.target.value))} className="w-20 ml-2 glass rounded-lg px-2 py-1 bg-transparent" /></label>
              <div className="h-2 rounded-full bg-white/10"><div className="bar-smooth h-full rounded-full bg-neon-cyan" style={{ width: `${Math.min(100, todayCount(progress) / progress.goal * 100)}%` }} /></div>
              <p className="text-xs text-gray-500 dark:text-white/60">Progresso salvo neste navegador.</p>
            </div>
          </motion.div>
        )}

        {mode === 'loading' && (
          <motion.div key="loading" {...MODE_MOTION} className="glass rounded-3xl p-8 text-center sm:p-12">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-neon-cyan" />
            <p role="status" className="text-gray-600 dark:text-white/70">{loadingMsg}</p>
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
              <div className="bar-smooth h-full bg-neon-cyan" style={{ width: `${Object.keys(revealed).length / questions.length * 100}%` }} />
            </div>
            <div className="mb-6 flex flex-wrap gap-2" aria-label="Navegação das questões">
              {questions.map((item, index) => <button key={item.id} onClick={() => setCurrent(index)} aria-label={`Ir para questão ${index + 1}${revealed[item.id] ? ', respondida' : ''}`}
                aria-current={index === current ? 'step' : undefined}
                className={`h-8 w-8 rounded-lg text-xs font-semibold ${index === current ? 'bg-neon-cyan text-ink-950' : revealed[item.id] ? 'bg-emerald-500/20 text-emerald-500' : 'glass hover:bg-white/10'}`}>{index + 1}</button>)}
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
                    className={`w-full rounded-2xl border px-3 py-3 text-left transition-colors disabled:cursor-default sm:px-5 sm:py-4 ${cls}`}
                  >
                    <span className="flex min-w-0 items-start gap-3">
                      <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-sm font-bold shrink-0">
                        {String.fromCharCode(65 + i)}
                      </span>
                      <QuestionOption question={q} index={i} className="flex-1 text-sm" />
                    </span>
                  </button>
                  <QuestionOptionZoom question={q} index={i} onZoom={setZoom} />
                </div>
              })}
            </div>
            {!revealed[q.id] && <button type="button" onClick={() => onOpenChat?.(buildQuestionContext(q))} className="btn btn-tutor mb-4"><Sparkles className="h-4 w-4" aria-hidden="true" />Pedir uma dica ao tutor</button>}
            <QuestionImageNotice question={q} className="mb-4" />

            <AnimatePresence>
              {revealed[q.id] && (
                <motion.div
                  ref={focusFeedback} tabIndex={-1} aria-label="Correção da resposta"
                  initial={false}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-2xl p-5 border mb-6 ${
                    answers[q.id] === q.correct
                      ? 'bg-emerald-500/15 border-emerald-400/40'
                      : 'bg-rose-500/15 border-rose-400/40'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {answers[q.id] === q.correct ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-400" />
                    )}
                    <span className="font-display font-bold">
                      {answers[q.id] === q.correct ? 'Correto!' : 'Resposta incorreta'}
                    </span>
                  </div>
                  {q.explain && <FormattedExplanation text={q.explain} />}
                   {answers[q.id] !== q.correct && (
                    <p className="text-gray-600 dark:text-white/70 text-sm mt-2">
                      Gabarito: <span className="font-bold text-neon-cyan">{String.fromCharCode(65 + q.correct)}</span>
                    </p>
                   )}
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
                      {[['again', 'Não lembrei'], ['hard', 'Difícil'], ['good', 'Bom'], ['easy', 'Fácil']].map(([rating, label]) => <button key={rating} onClick={() => {
                        recordResult(storedQuestion(q), answers[q.id] === q.correct, rating)
                        setRated((previous) => ({ ...previous, [q.id]: rating }))
                        toast(`Revisão ajustada: ${label.toLowerCase()}.`, 'success')
                      }} disabled={Boolean(rated[q.id])} aria-pressed={rated[q.id] === rating} className="glass min-h-8 rounded-lg px-3 py-1.5 text-xs aria-pressed:border-neon-cyan disabled:cursor-default">{label}</button>)}
                    </div>
                </motion.div>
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
                  onClick={finish}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-neon-cyan to-neon-violet text-ink-950 font-semibold text-sm"
                >
                  Finalizar
                </button>
              )}
            </div>
            <button type="button" onClick={() => setMode('config')} className="mt-4 min-h-8 text-sm text-accent underline underline-offset-2">Sair e salvar para depois</button>
          </motion.article>
        )}

        {mode === 'result' && result && (
          <motion.div key="result" {...MODE_MOTION} className="space-y-6">
            <div className="glass no-print rounded-3xl p-6 text-center sm:p-8">
              <h2 className="mb-3 font-display text-xl font-semibold">Resultado da prática</h2>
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
    </main>
  )
}
