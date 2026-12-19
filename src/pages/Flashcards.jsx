import DockGlass from '../components/DockGlass.jsx'
import React from 'react'
import { useStudyMotion } from '../lib/motion.js'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Trash2,
  X,
  Flame,
  Layers,
  Plus,
  Sparkles,
  Pencil,
  ArrowRight,
  RotateCw,
  CalendarCheck,
  Clock3,
  Check,
} from '../components/Glyphs.jsx'
import { useSearchParams } from 'react-router-dom'
import { askAI } from '../lib/ai.js'
import {
  dueFlashcardIds,
  MAX_CARD_BACK,
  MAX_CARD_FRONT,
  MAX_CARD_TOPIC,
  MAX_FLASHCARDS,
  readFlashcards,
  writeFlashcards,
} from '../lib/flashcards.js'
import { getAll, recordResult, removeReview } from '../lib/spaced.js'
import {
  getProgress,
  getStreak,
  recordFlashcardReview,
  todayFlashcardCount,
} from '../lib/progress.js'
import useModalFocus from '../lib/useModalFocus.js'

const fieldClass =
  'w-full rounded-xl border border-line bg-transparent px-4 py-3 text-sm'
const MathText = React.lazy(() => import('../components/MathText.jsx'))

function CardText({ text }) {
  if (!/\$[\s\S]+?\$|\\(?:frac|times|cdot)/.test(text)) return text
  return (
    <React.Suspense fallback={text}>
      <MathText text={text} />
    </React.Suspense>
  )
}

export default function Flashcards() {
  const { panel: panelMotion, fade: fadeMotion } = useStudyMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const [topic, setTopic] = React.useState('')
  const [cards, setCards] = React.useState(readFlashcards)
  const [current, setCurrent] = React.useState(0)
  const [flipped, setFlipped] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [notice, setNotice] = React.useState('')
  const [editor, setEditor] = React.useState(null)
  const [progress, setProgress] = React.useState(getProgress)
  const [schedule, setSchedule] = React.useState(getAll)
  const [deleteId, setDeleteId] = React.useState(null)
  const cancelRef = React.useRef(null)
  const deleteDialogRef = React.useRef(null)
  const requestRef = React.useRef(null)
  const subjectRef = React.useRef(null)
  const editorTopicRef = React.useRef(null)
  const createButtonRef = React.useRef(null)
  const editButtonRef = React.useRef(null)
  React.useEffect(() => () => requestRef.current?.abort(), [])
  const editorId = editor?.id
  React.useEffect(() => {
    if (editorId !== undefined) editorTopicRef.current?.focus()
  }, [editorId])
  useModalFocus(Boolean(deleteId), deleteDialogRef, cancelRef, () =>
    setDeleteId(null),
  )
  const cardToDelete = cards.find((item) => item.id === deleteId)
  const onlyDue = searchParams.get('revisao') === 'pendentes'
  const dueIds = dueFlashcardIds(cards, schedule)
  const visible = onlyDue ? cards.filter((item) => dueIds.has(item.id)) : cards
  const index = Math.min(current, visible.length - 1)
  const card = visible[index]
  const streak = getStreak(progress)
  const dueCardCount = dueIds.size
  const availableSlots = MAX_FLASHCARDS - cards.length
  const generationCount = Math.min(5, availableSlots)

  const save = (next) => {
    try {
      writeFlashcards(next)
      setCards(next)
      return true
    } catch {
      setError('Não foi possível salvar os cartões neste navegador.')
      return false
    }
  }

  const showCards = (dueOnly, position = 0) => {
    setSearchParams(dueOnly ? { revisao: 'pendentes' } : {}, { replace: true })
    setCurrent(position)
    setFlipped(false)
  }

  const generate = async (event) => {
    event.preventDefault()
    if (!topic.trim() || requestRef.current || generationCount < 1) return
    const controller = new AbortController()
    requestRef.current = controller
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const text = await askAI(
        [{ role: 'user', content: `Assunto: ${topic.trim()}` }],
        {
          task: 'flashcards',
          count: generationCount,
          max_tokens: 1000,
          format: 'json',
          signal: controller.signal,
        },
      )
      const parsed = JSON.parse(
        text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, ''),
      )
      if (!Array.isArray(parsed))
        throw new Error('A resposta recebida tem um formato inválido.')
      const existing = readFlashcards()
      const seen = new Set(
        existing.map((item) => item.front.trim().toLocaleLowerCase('pt-BR')),
      )
      const next = []
      for (const item of parsed) {
        if (
          next.length >=
          Math.min(generationCount, MAX_FLASHCARDS - existing.length)
        )
          break
        const front = typeof item?.front === 'string' ? item.front.trim() : ''
        const back = typeof item?.back === 'string' ? item.back.trim() : ''
        const key = front.toLocaleLowerCase('pt-BR')
        if (
          !front ||
          !back ||
          front.length > MAX_CARD_FRONT ||
          back.length > MAX_CARD_BACK ||
          seen.has(key)
        )
          continue
        seen.add(key)
        next.push({
          id: `card-${crypto.randomUUID()}`,
          topic: topic.trim(),
          front,
          back,
        })
      }
      if (!next.length)
        throw new Error('Nenhum cartão novo e válido foi gerado.')
      if (save([...next, ...existing])) {
        showCards(false)
        setNotice(
          next.length === 1
            ? '1 cartão adicionado.'
            : `${next.length} cartões adicionados.`,
        )
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setError(`Não foi possível gerar cartões. ${e.message}`)
    } finally {
      requestRef.current = null
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  const createCard = () =>
    setEditor({
      id: '',
      topic: topic.trim(),
      front: '',
      back: '',
    })

  const closeEditor = () => {
    const trigger = editor.id ? editButtonRef : createButtonRef
    setEditor(null)
    requestAnimationFrame(() => trigger.current?.focus())
  }

  const saveEditor = (event) => {
    event.preventDefault()
    setError('')
    setNotice('')
    const { id, topic: cardTopic, front, back } = editor
    if (![cardTopic, front, back].every((value) => value.trim())) {
      setError('Preencha assunto, pergunta e resposta.')
      return
    }
    const existing = readFlashcards()
    const previous = id && existing.find((item) => item.id === id)
    if (id && !previous) {
      setCards(existing)
      setError('Este cartão foi removido em outra aba.')
      closeEditor()
      return
    }
    if (!id && existing.length >= MAX_FLASHCARDS) {
      setError(`O baralho chegou ao limite de ${MAX_FLASHCARDS} cartões.`)
      return
    }
    const edited = {
      id: id || `card-${crypto.randomUUID()}`,
      topic: cardTopic.trim(),
      front: front.trim(),
      back: back.trim(),
    }
    const updated = id
      ? existing.map((item) => (item.id === id ? edited : item))
      : [edited, ...existing]
    if (!save(updated)) return
    if (
      previous &&
      (previous.front !== edited.front || previous.back !== edited.back)
    ) {
      removeReview(id)
      setSchedule(getAll())
    }
    showCards(false, Math.max(0, updated.indexOf(edited)))
    closeEditor()
    setNotice(id ? 'Cartão atualizado.' : 'Cartão criado.')
  }

  const rate = (rating) => {
    if (!dueIds.has(card.id)) return
    const remembered = rating !== 'again'
    if (!recordResult({ ...card, source: 'flashcard' }, remembered, rating)) {
      setError('Não foi possível salvar a revisão neste navegador.')
      return
    }
    setSchedule(getAll())
    setProgress(recordFlashcardReview())
    setError('')
    setNotice('Revisão registrada.')
    setFlipped(false)
    if (onlyDue) setCurrent((n) => Math.min(n, Math.max(0, visible.length - 2)))
    else setCurrent((n) => (n + 1) % visible.length)
  }

  const confirmDelete = () => {
    if (!save(readFlashcards().filter((item) => item.id !== deleteId))) {
      setDeleteId(null)
      return
    }
    removeReview(deleteId)
    setSchedule(getAll())
    setCurrent(0)
    setFlipped(false)
    setDeleteId(null)
  }

  return (
    <main className="app-page question-studio studio-home fc-studio">
      <header className="practice-heading">
        <div className="practice-identity">
          <span className="practice-mark" aria-hidden="true">
            <Layers illustrated size={32} />
          </span>
          <div>
            <p className="page-kicker">Revisão espaçada</p>
            <h1>Flashcards</h1>
          </div>
        </div>
        <button
          ref={createButtonRef}
          onClick={createCard}
          type="button"
          className="btn btn-primary"
          disabled={!availableSlots || !!editor || loading}
        >
          <Plus size={18} /> Criar cartão
        </button>
      </header>
      <div className="practice-config fc-grid">
        <div className="min-w-0">
          {error && (
            <p key={error} role="alert" className="text-[var(--danger)]">
              {error}
            </p>
          )}
          <p
            role="status"
            className={notice ? 'mb-3 text-sm text-muted' : 'sr-only'}
          >
            {notice}
          </p>

          {editor && (
            <form
              onSubmit={saveEditor}
              className="fc-editor liquid-panel space-y-4"
            >
              <DockGlass />
              <h2 className="font-display text-xl font-semibold">
                {editor.id ? 'Editar cartão' : 'Novo cartão'}
              </h2>
              <div>
                <label htmlFor="card-topic" className="block text-sm">
                  Assunto
                </label>
                <input
                  id="card-topic"
                  ref={editorTopicRef}
                  className={`mt-1 ${fieldClass}`}
                  required
                  maxLength={MAX_CARD_TOPIC}
                  value={editor.topic}
                  onChange={(event) =>
                    setEditor({ ...editor, topic: event.target.value })
                  }
                />
              </div>
              <div>
                <label htmlFor="card-front" className="block text-sm">
                  Pergunta
                </label>
                <textarea
                  id="card-front"
                  className={`mt-1 ${fieldClass}`}
                  required
                  maxLength={MAX_CARD_FRONT}
                  rows={3}
                  value={editor.front}
                  onChange={(event) =>
                    setEditor({ ...editor, front: event.target.value })
                  }
                />
              </div>
              <div>
                <label htmlFor="card-back" className="block text-sm">
                  Resposta
                </label>
                <textarea
                  id="card-back"
                  className={`mt-1 ${fieldClass}`}
                  required
                  maxLength={MAX_CARD_BACK}
                  rows={4}
                  value={editor.back}
                  onChange={(event) =>
                    setEditor({ ...editor, back: event.target.value })
                  }
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <button className="btn btn-primary">Salvar cartão</button>
                <button
                  type="button"
                  onClick={closeEditor}
                  className="btn btn-ghost"
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {!editor && (
            <>
              <div className="fc-head">
                <h2>
                  {onlyDue ? 'Pendentes' : 'Meu baralho'}{' '}
                  <span>{card ? index + 1 + ' / ' + visible.length : 0}</span>
                </h2>
                {(cards.length > 0 || onlyDue) && (
                  <button
                    className="btn btn-ghost"
                    onClick={() => showCards(!onlyDue)}
                  >
                    {onlyDue ? 'Ver todos' : 'Revisar pendentes'}
                  </button>
                )}
              </div>
              {card ? (
                <section key={card.id} className="fc-stage liquid-panel">
                  <DockGlass />
                  <p className="break-words text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                    {card.topic}
                  </p>
                  <h2 className="break-words font-display text-2xl font-semibold leading-snug whitespace-pre-line">
                    <CardText text={card.front} />
                  </h2>
                  {flipped ? (
                    <p className="fc-answer answer-in break-words border-t border-line pt-5 text-fg whitespace-pre-line">
                      <CardText text={card.back} />
                    </p>
                  ) : (
                    <button
                      onClick={() => setFlipped(true)}
                      className="btn btn-primary"
                    >
                      <RotateCw size={17} /> Mostrar resposta
                    </button>
                  )}
                  <div className="fc-tools">
                    {flipped && dueIds.has(card.id) && (
                      <div
                        className="fc-ratings answer-in"
                        style={{ '--answer-delay': '60ms' }}
                      >
                        <button
                          onClick={() => rate('again')}
                          className="btn btn-ghost"
                        >
                          Não lembrei · 1 dia
                        </button>
                        <button
                          onClick={() => rate('hard')}
                          className="btn btn-ghost"
                        >
                          Difícil
                        </button>
                        <button
                          onClick={() => rate('good')}
                          className="btn btn-primary"
                        >
                          Bom
                        </button>
                        <button
                          onClick={() => rate('easy')}
                          className="btn btn-ghost"
                        >
                          Fácil
                        </button>
                      </div>
                    )}
                    {flipped && !dueIds.has(card.id) && (
                      <p className="w-full text-sm text-muted">
                        Próxima revisão em{' '}
                        {new Date(
                          schedule.find((item) => item.id === card.id)
                            ?.nextReview,
                        ).toLocaleDateString('pt-BR')}
                        .
                      </p>
                    )}
                    {visible.length > 1 && (
                      <button
                        onClick={() => {
                          setCurrent((index + 1) % visible.length)
                          setFlipped(false)
                        }}
                        className="btn btn-ghost"
                      >
                        Próximo <ArrowRight size={15} />
                      </button>
                    )}
                    <button
                      ref={editButtonRef}
                      onClick={() => setEditor(card)}
                      className="btn btn-ghost"
                    >
                      <Pencil size={15} />
                      Editar cartão
                    </button>
                    <button
                      onClick={() => setDeleteId(card.id)}
                      className="btn btn-ghost"
                    >
                      <Trash2 className="w-4 h-4" /> Excluir
                    </button>
                  </div>
                </section>
              ) : (
                <section className="fc-empty">
                  <div className="fc-fan" aria-hidden="true">
                    <i />
                    <i />
                    <span>
                      {onlyDue ? <Check size={34} /> : <Sparkles size={31} />}
                    </span>
                  </div>
                  <h2>{onlyDue ? 'Revisão em dia' : 'Seu primeiro cartão'}</h2>
                  <p>
                    {onlyDue
                      ? 'Volte quando a próxima revisão estiver disponível.'
                      : 'Escreva uma pergunta e uma resposta ou gere cartões a partir de um assunto.'}
                  </p>
                  {!onlyDue && (
                    <button
                      className="btn btn-primary"
                      disabled={loading}
                      onClick={() => subjectRef.current?.focus()}
                    >
                      <Sparkles size={16} /> Gerar por assunto
                    </button>
                  )}
                </section>
              )}
            </>
          )}
        </div>
        <aside className="fc-side">
          <section className="liquid-panel">
            <DockGlass />
            <h2>
              <Sparkles illustrated size={21} /> Gerar com IA
            </h2>
            <label htmlFor="fc-subject">Assunto dos flashcards</label>
            <form onSubmit={generate} className="flex flex-col gap-3">
              <input
                id="fc-subject"
                ref={subjectRef}
                aria-label="Assunto dos flashcards"
                maxLength={MAX_CARD_TOPIC}
                required
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="Ex. Fotossíntese"
                className={`${fieldClass} min-w-0 flex-1`}
              />
              <button
                disabled={
                  loading || !!editor || !generationCount || !topic.trim()
                }
                className="btn btn-ghost fc-generate disabled:opacity-50"
              >
                <Sparkles size={17} />
                {loading
                  ? 'Gerando…'
                  : generationCount === 1
                    ? 'Gerar 1 cartão'
                    : `Gerar ${generationCount || 5} cartões`}
              </button>
            </form>
            {!availableSlots && (
              <p className="mt-3 text-sm text-muted">
                Você atingiu o limite de {MAX_FLASHCARDS} cartões. Exclua um
                para adicionar outro.
              </p>
            )}
          </section>
          <section className="fc-stats">
            <h2>Resumo do dia</h2>
            <p>
              <CalendarCheck size={18} />
              <span>
                {todayFlashcardCount(progress)}{' '}
                {todayFlashcardCount(progress) === 1
                  ? 'flashcard revisado hoje'
                  : 'flashcards revisados hoje'}
              </span>
            </p>
            <p>
              <Clock3 size={18} />
              {dueCardCount}{' '}
              {dueCardCount === 1
                ? 'cartão para revisar'
                : 'cartões para revisar'}
            </p>
            <p>
              <Flame size={18} />
              {streak} {streak === 1 ? 'dia' : 'dias'} de sequência
            </p>
          </section>
        </aside>
      </div>
      <AnimatePresence>
        {cardToDelete && (
          <motion.div
            {...fadeMotion}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          >
            <div
              className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
              onClick={() => setDeleteId(null)}
              aria-hidden="true"
            />
            <motion.div
              {...panelMotion}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-title"
              aria-describedby="delete-description"
              ref={deleteDialogRef}
              className="relative w-full max-w-md rounded-3xl border border-line bg-[var(--bg-raised)] p-7 shadow-[var(--shadow-soft)]"
            >
              <button
                onClick={() => setDeleteId(null)}
                aria-label="Fechar aviso"
                className="absolute right-5 top-5 inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-muted hover:bg-[var(--bg-subtle)] hover:text-fg"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h2
                id="delete-title"
                className="font-display text-2xl font-bold text-fg"
              >
                Excluir flashcard?
              </h2>
              <p
                id="delete-description"
                className="mt-2 text-sm leading-relaxed text-muted"
              >
                Este cartão será removido da sua lista. Essa ação não pode ser
                desfeita.
              </p>
              <div className="mt-5 rounded-2xl border border-line bg-[var(--bg-subtle)] px-4 py-3">
                <p className="text-xs font-semibold text-muted">
                  {cardToDelete.topic}
                </p>
                <p className="mt-1 line-clamp-2 text-sm font-medium text-fg">
                  {cardToDelete.front}
                </p>
              </div>
              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  ref={cancelRef}
                  onClick={() => setDeleteId(null)}
                  className="btn btn-ghost !min-h-11 !px-5 !py-3 text-sm"
                >
                  Manter cartão
                </button>
                <button
                  onClick={confirmDelete}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--danger)] px-5 py-3 text-sm font-semibold text-white hover:opacity-90"
                >
                  <Trash2 className="h-4 w-4" /> Excluir cartão
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
