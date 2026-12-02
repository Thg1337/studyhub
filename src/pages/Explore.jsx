import React from 'react'
import { studySubjects, topicsForSubject } from '../lib/studySession.js'
import { motion, AnimatePresence } from 'framer-motion'
import StudyPageHeader from '../components/StudyPageHeader.jsx'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, Sparkles, Play, Loader2, BookOpen, Youtube, BrainCircuit, Calculator, ListChecks } from 'lucide-react'
import Skeleton from '../components/Skeleton.jsx'
import { useToast } from '../components/Toast.jsx'
import { askAI } from '../lib/ai.js'
import { safeImageUrl } from '../lib/safeUrl.js'
import { serviceHttpError, serviceNetworkError, serviceResponseError } from '../lib/serviceErrors.js'

const AIResponse = React.lazy(() => import('../components/AIResponse.jsx'))
const TOPIC_LIMIT = 190
const VIDEO_ID = /^[a-zA-Z0-9_-]{11}$/
const SUGGESTIONS = ['Função quadrática', 'Fotossíntese', 'Revolução Francesa', 'Lei de Hess', 'Interpretação de texto']

const ENTITY_MAP = {
  nbsp: '\u00A0',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  mdash: '—',
  ndash: '–',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“'
}
function decodeEntities(text) {
  if (!text) return text
  return String(text).replace(/&([a-zA-Z]+|#(\d+)|#x([0-9a-fA-F]+));/g, (match, name, dec, hex) => {
    if (name.startsWith('#')) {
      const code = dec ? parseInt(dec, 10) : parseInt(hex, 16)
      if (Number.isInteger(code) && code > 0 && code <= 0x10FFFF) return String.fromCodePoint(code)
      return match
    }
    return Object.prototype.hasOwnProperty.call(ENTITY_MAP, name) ? ENTITY_MAP[name] : match
  })
}

function RichResponse({ text }) {
  if (!text) return null
  const decoded = decodeEntities(text)
  return <React.Suspense fallback={<p className="whitespace-pre-line text-sm">{decoded}</p>}>
    <AIResponse text={decoded} />
  </React.Suspense>
}

function parseReview(text) {
  const cards = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''))
  if (!Array.isArray(cards)) throw new Error('A revisão veio em um formato inesperado. Tente novamente.')
  const usable = cards.filter((card) => typeof card?.question === 'string' && card.question.trim() &&
    typeof card.answer === 'string' && card.answer.trim() && card.question.trim() !== card.answer.trim())
  if (!usable.length) throw new Error('A revisão não trouxe perguntas utilizáveis. Tente novamente.')
  return usable.slice(0, 5)
}

function fetchAI(topic, signal) {
  return askAI([
    { role: 'system', content: 'Você é um tutor de estudos. Explique em português do Brasil com um resumo inicial, tópicos curtos e um exemplo. Até 200 palavras. Use Markdown simples e fórmulas entre $...$ ou $$...$$. Se houver dúvida factual ou dados ausentes, seja transparente. Confira as contas.' },
    { role: 'user', content: `Explique o assunto: ${topic}` }
  ], { max_tokens: 800, signal })
}

async function fetchVideos(topic, signal) {
  const response = await fetch(`/api/youtube?q=${encodeURIComponent(`${topic} aula`)}&maxResults=6`, { signal })
    .catch(() => { throw serviceNetworkError('vídeos') })
  if (!response.ok) throw await serviceResponseError('vídeos', response)
  const data = await response.json().catch(() => { throw serviceHttpError('vídeos', 503) })
  if (!Array.isArray(data.items)) return []
  return data.items.filter((item) => VIDEO_ID.test(item?.id?.videoId || '') && typeof item?.snippet?.title === 'string')
    .map((item) => ({
      id: item.id.videoId,
      title: decodeEntities(item.snippet.title),
      channel: decodeEntities(item.snippet.channelTitle),
      thumb: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url
    }))
}

export default function Explore() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlTopic = (searchParams.get('topic') || '').trim().slice(0, TOPIC_LIMIT)
  const toast = useToast()
  const [topic, setTopic] = React.useState(urlTopic)
  const [activeTopic, setActiveTopic] = React.useState('')
  const [aiText, setAiText] = React.useState('')
  const [loadingAI, setLoadingAI] = React.useState(false)
  const [videos, setVideos] = React.useState([])
  const [loadingVideos, setLoadingVideos] = React.useState(false)
  const [error, setError] = React.useState('')
  const [videoError, setVideoError] = React.useState('')
  const [playingId, setPlayingId] = React.useState(null)
  const [summary, setSummary] = React.useState(null)
  const [loadingSummary, setLoadingSummary] = React.useState(false)
  const [summaryKind, setSummaryKind] = React.useState('resumo')
  const [summaryError, setSummaryError] = React.useState('')
  const searchRequest = React.useRef(null)
  const summaryRequest = React.useRef(null)
  const resultsHeading = React.useRef(null)
  const explanationHeading = React.useRef(null)
  const videosHeading = React.useRef(null)
  const focusTopic = React.useRef(null)

  const fetchSummary = async () => {
    const t = activeTopic
    if (!t) { toast('Informe um assunto.', 'error'); return }
    const kind = summaryKind
    if (summaryRequest.current) return
    const request = new AbortController()
    summaryRequest.current = request
    setLoadingSummary(true)
    setSummary(null)
    setSummaryError('')
    try {
      const instructions = {
        resumo: 'Gere um resumo de revisão de 1 página, em tópicos curtos, com conceitos, fórmulas e pontos-chave. Use markdown simples.',
        mapa: 'Descreva um mapa mental em lista Markdown com assunto central, ramos e sub-ramos. Use listas aninhadas para mostrar as conexões mais importantes para o ENEM.',
        formulas: 'Gere uma folha de fórmulas e relações essenciais. Explique o significado de cada variável e quando usar cada fórmula. Se não houver fórmulas, apresente regras-chave.',
        revisao: 'Gere 5 perguntas curtas sobre o assunto, com respostas separadas. Responda somente com um array JSON de objetos {"question":"pergunta sem resposta","answer":"resposta curta"} sem bloco de código.'
      }
      const instruction = instructions[kind] || instructions.resumo
      const messages = [
        { role: 'system', content: `Você é um tutor em português do Brasil. ${instruction} Use Markdown simples, sem entidades HTML. Coloque fórmulas entre $...$ ou $$...$$, confira as contas e não use comandos LaTeX fora das fórmulas.` },
        { role: 'user', content: `Assunto: ${t}` }
      ]
      const text = await askAI(messages, { temperature: 0.5, max_tokens: 1200, signal: request.signal, format: kind === 'revisao' ? 'json' : undefined })
      if (request.signal.aborted) return
      const cards = kind === 'revisao' ? parseReview(text) : null
      setSummary({ kind, text, topic: t, cards })
    } catch (e) {
      if (!request.signal.aborted) setSummaryError(e instanceof SyntaxError ? 'A revisão veio em um formato inesperado. Tente novamente.' : e.message || 'Não foi possível gerar o material.')
    } finally {
      if (summaryRequest.current === request) {
        summaryRequest.current = null
        setLoadingSummary(false)
      }
    }
  }

  const loadExplanation = React.useCallback((topic, request) => {
    setError('')
    setLoadingAI(true)
    fetchAI(topic, request.signal)
      .then((text) => { if (!request.signal.aborted) setAiText(text) })
      .catch((error) => { if (!request.signal.aborted) setError(error.message || 'Não foi possível consultar a IA.') })
      .finally(() => { if (!request.signal.aborted) setLoadingAI(false) })
  }, [])

  const loadVideos = React.useCallback((topic, request) => {
    setVideoError('')
    setLoadingVideos(true)
    fetchVideos(topic, request.signal)
      .then((items) => { if (!request.signal.aborted) setVideos(items) })
      .catch((error) => { if (!request.signal.aborted) setVideoError(error.message || 'Não foi possível buscar vídeos.') })
      .finally(() => { if (!request.signal.aborted) setLoadingVideos(false) })
  }, [])

  const search = React.useCallback((t) => {
    searchRequest.current?.abort()
    summaryRequest.current?.abort()
    summaryRequest.current = null
    setSummary(null)
    setSummaryError('')
    setLoadingSummary(false)
    const request = new AbortController()
    searchRequest.current = request
    setActiveTopic(t)
    setAiText('')
    setVideos([])
    setPlayingId(null)
    loadExplanation(t, request)
    loadVideos(t, request)
  }, [loadExplanation, loadVideos])

  const focusResults = React.useCallback(() => {
    focusTopic.current = null
    resultsHeading.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    resultsHeading.current?.focus({ preventScroll: true })
  }, [])

  const selectTopic = (value) => {
    const selected = value.trim().slice(0, TOPIC_LIMIT)
    if (!selected) return
    focusTopic.current = selected
    setTopic(selected)
    if (selected === urlTopic) {
      search(selected)
      if (selected === activeTopic) focusResults()
    } else setSearchParams({ topic: selected })
  }

  const handleSearch = (event) => {
    event.preventDefault()
    selectTopic(topic)
  }

  React.useEffect(() => {
    setTopic(urlTopic)
    if (urlTopic) search(urlTopic)
    else {
      setActiveTopic('')
      setSummary(null)
      setSummaryError('')
      setError('')
      setVideoError('')
      setLoadingAI(false)
      setLoadingVideos(false)
      setLoadingSummary(false)
    }
    return () => {
      searchRequest.current?.abort()
      summaryRequest.current?.abort()
    }
  }, [urlTopic, search])

  React.useLayoutEffect(() => {
    if (activeTopic && focusTopic.current === activeTopic) focusResults()
  }, [activeTopic, focusResults])

  const practiceTopic = topic.trim()
  const subject = studySubjects.find((name) => name.toLocaleLowerCase('pt-BR') === activeTopic.toLocaleLowerCase('pt-BR'))
  const practicePath = subject && topicsForSubject(subject).length
    ? `/quiz/${encodeURIComponent(subject)}?estudo=treino`
    : `/quiz/${encodeURIComponent(subject || 'Geral')}?estudo=gerar&topic=${encodeURIComponent(activeTopic)}`
  const playingVideo = videos.find((video) => video.id === playingId)
  const explanationStatus = !activeTopic ? '' : error || (loadingAI
    ? `Buscando explicação sobre ${activeTopic}.` : aiText ? `Explicação sobre ${activeTopic} disponível.` : '')
  const videoStatus = !activeTopic ? '' : videoError || (loadingVideos ? `Buscando videoaulas sobre ${activeTopic}.`
    : videos.length === 1 ? '1 videoaula encontrada.' : videos.length ? `${videos.length} videoaulas encontradas.` : 'Nenhum vídeo encontrado.')
  const materialStatus = summaryError || (loadingSummary ? 'Preparando material…' : summary ? 'Material de estudo disponível.' : '')

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
      <StudyPageHeader description="Encontre explicações, videoaulas e exercícios de revisão por assunto.">
        Entenda um <span className="text-gradient">assunto</span>
      </StudyPageHeader>

      <form onSubmit={handleSearch} className="study-card mb-4 space-y-3">
        <label htmlFor="explore-topic" className="block text-sm font-medium">O que você quer estudar?</label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          id="explore-topic"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          maxLength={TOPIC_LIMIT}
          placeholder="Ex. Fotossíntese"
          className="min-w-0 flex-1 rounded-xl border border-line bg-transparent px-3 py-2 text-base placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={!practiceTopic || ((loadingAI || loadingVideos) && practiceTopic === activeTopic)}
          className="btn btn-primary justify-center disabled:opacity-50"
        >
          {(loadingAI || loadingVideos) && practiceTopic === activeTopic ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Buscar
        </button>
        </div>
        <details className="text-xs text-muted"><summary className="w-fit cursor-pointer">Como funciona a busca</summary><p className="mt-2">O assunto é enviado à Groq para gerar a explicação e ao YouTube para buscar vídeos. O vídeo só é reproduzido quando você o seleciona.</p></details>
      </form>
      <p role="status" aria-label="Status da explicação" className="sr-only">{explanationStatus}</p>
      <p role="status" aria-label="Status das videoaulas" className="sr-only">{videoStatus}</p>
      <p role="status" aria-label="Status do material de estudo" className="sr-only">{materialStatus}</p>
      {!activeTopic && (
        <section aria-labelledby="explore-suggestions">
          <h2 id="explore-suggestions" className="text-sm font-semibold">Sugestões para começar</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                onClick={() => selectTopic(suggestion)}
                type="button"
                className="btn btn-ghost !px-3 text-sm"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </section>
      )}

      <AnimatePresence>
        {activeTopic && (
          <motion.div
            initial={{ y: 10 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <h2 ref={resultsHeading} tabIndex={-1} className="mb-4 scroll-mt-28 break-words font-display text-2xl font-semibold">{activeTopic}</h2>
            <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
              <div className="min-w-0 space-y-5">
                <section className="study-card flex flex-col" aria-labelledby="explore-explanation">
                  <div className="flex items-center gap-2 mb-4">
                    <BookOpen className="w-5 h-5 text-neon-cyan" aria-hidden="true" />
                    <h3 id="explore-explanation" ref={explanationHeading} tabIndex={-1} className="scroll-mt-28 font-display text-xl font-bold">Entenda o assunto</h3>
                  </div>
                  {loadingAI ? (
                    <div className="space-y-3" aria-hidden="true">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-5/6" />
                      <Skeleton className="h-4 w-2/3" />
                    </div>
                  ) : error ? (
                    <div className="space-y-3">
                      <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
                      <button type="button" onClick={() => {
                        explanationHeading.current?.focus()
                        loadExplanation(activeTopic, searchRequest.current)
                      }} className="btn btn-ghost">Buscar explicação novamente</button>
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto scrollbar-thin pr-1">
                      <RichResponse key={activeTopic} text={aiText} />
                    </div>
                  )}
                  {!loadingAI && !error && aiText && <Link to={practicePath} className="btn btn-primary mt-5 w-full sm:w-fit">Praticar este assunto</Link>}
                </section>

                <section className="study-card" aria-labelledby="explore-material">
                  <h3 id="explore-material" className="font-display text-xl font-semibold">Material de estudo</h3>
                  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tipo de material de estudo">
                    {[
                      ['resumo', BookOpen, 'Resumo'],
                      ['mapa', BrainCircuit, 'Mapa mental'],
                      ['formulas', Calculator, 'Fórmulas'],
                      ['revisao', ListChecks, 'Revisão 5 min']
                    ].map(([key, Icon, label]) => <button key={key} type="button" onClick={() => setSummaryKind(key)} aria-pressed={summaryKind === key}
                      className={`btn btn-ghost !px-3 text-sm ${summaryKind === key ? 'btn-tutor' : ''}`}><Icon className="h-4 w-4" aria-hidden="true" />{label}</button>)}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={fetchSummary} aria-disabled={loadingSummary} className="btn btn-ghost aria-disabled:opacity-50">
                      {loadingSummary ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <BookOpen className="h-4 w-4" aria-hidden="true" />}
                      Gerar {({ resumo: 'resumo', mapa: 'mapa mental', formulas: 'fórmulas', revisao: 'revisão' })[summaryKind]}
                    </button>
                  </div>
                  {loadingSummary && <p className="mt-2 text-sm text-muted">Preparando material…</p>}
                  {summaryError && <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">{summaryError}</p>}
                </section>

                {summary && (
                  <section className="study-card" aria-labelledby="explore-material-result">
                    <div className="mb-4 flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-neon-cyan" aria-hidden="true" />
                      <h3 id="explore-material-result" className="font-display text-xl font-bold">{({ resumo: 'Resumo de revisão', mapa: 'Mapa mental em texto', formulas: 'Fórmulas e regras', revisao: 'Revisão ativa de 5 minutos' })[summary.kind]}</h3>
                    </div>
                    <p className="mb-3 break-words text-sm text-muted">{summary.topic}</p>
                    {summary.cards ? <>
                      <p className="mb-4 text-sm text-muted">Tente responder cada pergunta antes de abrir a resposta.</p>
                      <ol className="space-y-4">
                        {summary.cards.map((card, index) => <li key={index} className="rounded-2xl border border-line p-4">
                          <RichResponse text={card.question} />
                          <details className="mt-2">
                            <summary className="min-h-8 cursor-pointer text-sm font-medium text-accent">Mostrar resposta {index + 1}</summary>
                            <RichResponse text={card.answer} />
                          </details>
                        </li>)}
                      </ol>
                    </> : <RichResponse text={summary.text} />}
                  </section>
                )}
              </div>

              <section className="study-card flex min-w-0 flex-col" aria-labelledby="explore-videos">
                <div className="flex items-center gap-2 mb-4">
                  <Youtube className="w-5 h-5 text-neon-pink" aria-hidden="true" />
                  <h3 id="explore-videos" ref={videosHeading} tabIndex={-1} className="scroll-mt-28 font-display text-xl font-bold">Videoaulas</h3>
                </div>
                {loadingVideos ? (
                  <div className="space-y-3" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex gap-3">
                        <Skeleton className="w-28 h-16 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : videoError ? (
                  <div className="space-y-3">
                    <p className="text-sm text-rose-700 dark:text-rose-300">{videoError}</p>
                    <button type="button" onClick={() => {
                      videosHeading.current?.focus()
                      loadVideos(activeTopic, searchRequest.current)
                    }} className="btn btn-ghost">Buscar vídeos novamente</button>
                  </div>
                ) : videos.length === 0 ? (
                  <p className="text-gray-500 dark:text-white/50 text-sm">Nenhum vídeo encontrado.</p>
                ) : (
                  <div key={`videos-${activeTopic}`} className="answer-in space-y-4">
                    {/* Player */}
                    <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/60 border border-gray-200 dark:border-white/10">
                      {playingVideo ? (
                        <iframe
                          src={`https://www.youtube.com/embed/${playingVideo.id}?autoplay=1&rel=0`}
                          title={playingVideo.title}
                          className="absolute inset-0 w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface px-4 text-center text-muted">
                          <Play className="w-10 h-10" />
                          <span className="text-sm">Selecione um vídeo abaixo para assistir aqui</span>
                        </div>
                      )}
                    </div>
                    {playingVideo && <a href={`https://www.youtube.com/watch?v=${playingVideo.id}`} target="_blank" rel="noopener noreferrer"
                      className="inline-block min-h-8 text-sm text-accent underline underline-offset-2">Abrir vídeo no YouTube</a>}

                    {/* List */}
                    <div className="space-y-2 flex-1 overflow-y-auto scrollbar-thin pr-1">
                      {videos.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => setPlayingId(v.id)}
                          aria-pressed={playingId === v.id}
                          className={`w-full flex gap-3 p-2 rounded-xl transition-colors text-left group ${
                            playingId === v.id ? 'bg-white/10 border border-neon-cyan/40' : 'hover:bg-white/5'
                          }`}
                        >
                          <div className="relative shrink-0">
                            {safeImageUrl(v.thumb) ? <img src={safeImageUrl(v.thumb)} alt="" loading="lazy" decoding="async" width="112" height="64" className="h-14 w-20 rounded-lg object-cover sm:h-16 sm:w-28" /> : null}
                            <div className="absolute inset-0 flex items-center justify-center">
                              <Play className="w-6 h-6 text-gray-900 dark:text-white drop-shadow opacity-80 group-hover:opacity-100" />
                            </div>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium line-clamp-2 group-hover:text-neon-cyan transition-colors">{v.title}</div>
                            <div className="text-xs text-gray-500 dark:text-white/50 mt-1 truncate">{v.channel}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </main>
  )
}
