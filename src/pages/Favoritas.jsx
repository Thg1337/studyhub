import StudySelect from '../components/StudySelect.jsx'
import React from 'react'
import DockGlass from '../components/DockGlass.jsx'
import { Link } from 'react-router-dom'
import {
  Bot,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Search,
  Sparkles,
  Star,
  Bookmark,
  ArrowUpRight,
  ClipboardCheck,
  ListChecks,
  X,
  Trash2,
  XCircle,
} from '../components/Glyphs.jsx'
import {
  getFavorites,
  removeFavorite,
  updateFavoriteAnswer,
} from '../lib/favorites.js'
import { askAI } from '../lib/ai.js'
import {
  QuestionImageDialog,
  QuestionImageNotice,
  QuestionOption,
  QuestionOptionZoom,
  QuestionSource,
  QuestionStem,
} from '../components/QuestionContent.jsx'
import { buildQuestionContext } from '../lib/questionContext.js'

const AIResponse = React.lazy(() => import('../components/AIResponse.jsx'))

function groupName(item) {
  const name = item.subject || item.area || item.topic
  return name && name !== 'Não classificada' ? name : 'Outras matérias'
}

export default function Favoritas({ onOpenChat }) {
  const [favorites, setFavorites] = React.useState(getFavorites)
  const [search, setSearch] = React.useState('')
  const [subject, setSubject] = React.useState('')
  const [zoom, setZoom] = React.useState(null)
  const requestVersions = React.useRef(new Map())
  const [explanations, setExplanations] = React.useState({})
  const [revealed, setRevealed] = React.useState({})
  React.useEffect(() => () => requestVersions.current.clear(), [])
  const subjects = React.useMemo(
    () =>
      [...new Set(favorites.map(groupName))].sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      ),
    [favorites],
  )
  const filtered = React.useMemo(
    () =>
      favorites.filter(
        (item) =>
          (!subject || groupName(item) === subject) &&
          `${item.q || ''} ${item.topic || ''} ${groupName(item)}`
            .toLocaleLowerCase('pt-BR')
            .includes(search.toLocaleLowerCase('pt-BR')),
      ),
    [favorites, search, subject],
  )
  const groups = React.useMemo(
    () =>
      Object.groupBy
        ? Object.groupBy(filtered, groupName)
        : filtered.reduce((acc, item) => {
            ;(acc[groupName(item)] ||= []).push(item)
            return acc
          }, {}),
    [filtered],
  )

  const remove = (id) => {
    requestVersions.current.delete(id)
    removeFavorite(id)
    const remaining = getFavorites()
    setFavorites(remaining)
    if (!remaining.some((item) => groupName(item) === subject)) setSubject('')
    if (!remaining.length) setSearch('')
  }

  const answer = (item, index) => {
    requestVersions.current.delete(item.id)
    updateFavoriteAnswer(item.id, index)
    setFavorites(getFavorites())
    setExplanations((previous) => {
      const next = { ...previous }
      delete next[item.id]
      return next
    })
  }

  const explain = async (item) => {
    if (requestVersions.current.has(item.id)) return
    const request = Symbol()
    requestVersions.current.set(item.id, request)
    const selected = item.userAnswer
    const reveal = Number.isInteger(selected) || Boolean(revealed[item.id])
    setExplanations((previous) => ({
      ...previous,
      [item.id]: { pending: true },
    }))
    try {
      const kind = !reveal
        ? 'hint'
        : !Number.isInteger(selected)
          ? 'solution'
          : selected === item.correct
            ? 'correct'
            : 'incorrect'
      const response = await askAI(
        [
          {
            role: 'user',
            content: buildQuestionContext(item, selected, { reveal }),
          },
        ],
        { task: 'favorite', kind, max_tokens: 1200, temperature: 0.3 },
      )
      if (requestVersions.current.get(item.id) === request) {
        setExplanations((previous) => ({
          ...previous,
          [item.id]: { text: response },
        }))
      }
    } catch (error) {
      if (requestVersions.current.get(item.id) === request) {
        setExplanations((previous) => ({
          ...previous,
          [item.id]: { error: error.message },
        }))
      }
    } finally {
      if (requestVersions.current.get(item.id) === request)
        requestVersions.current.delete(item.id)
    }
  }

  const unanswered = favorites.filter(
    (item) => !Number.isInteger(item.userAnswer),
  ).length
  const clearFilters = () => {
    setSearch('')
    setSubject('')
  }
  return (
    <main className="app-page question-studio studio-home saved-studio">
      <header className="practice-heading">
        <div className="practice-identity">
          <span className="practice-mark" aria-hidden="true">
            <Bookmark illustrated size={32} />
          </span>
          <div>
            <p className="page-kicker">Minha coleção</p>
            <h1>Questões salvas</h1>
          </div>
        </div>
        {favorites.length > 0 && (
          <Link to="/quiz/Matemática" className="btn btn-primary">
            Buscar questões <ArrowUpRight size={17} />
          </Link>
        )}
      </header>
      {favorites.length > 0 ? (
        <>
          <div className="saved-filter liquid-panel">
            <DockGlass />
            <label>
              <Search size={18} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por enunciado ou assunto"
                aria-label="Buscar nas favoritas"
              />
            </label>
            <StudySelect
              label="Filtrar por matéria"
              value={subject}
              onChange={setSubject}
              options={[{ value: '', label: 'Todas as matérias' }, ...subjects]}
            />
          </div>
          <div className="saved-count">
            <p role="status">
              {filtered.length} de {favorites.length}{' '}
              {favorites.length === 1 ? 'questão salva' : 'questões salvas'}
            </p>
            {search || subject ? (
              <button onClick={clearFilters}>
                <X size={16} />
                Limpar filtros
              </button>
            ) : (
              <span>{unanswered} sem resposta</span>
            )}
          </div>
          {filtered.length ? (
            Object.entries(groups)
              .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
              .map(([name, items]) => (
                <section key={name} className="mb-10 saved-group">
                  <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold">
                    <span
                      className="h-2 w-2 rounded-full bg-[var(--accent)]"
                      aria-hidden="true"
                    />{' '}
                    {name}{' '}
                    <span className="text-sm font-normal text-muted">
                      ({items.length})
                    </span>
                  </h2>
                  <div className="favorites-grid">
                    {items.map((item) => (
                      <article key={item.id} className="saved-question">
                        <div className="mb-5 flex items-center justify-between gap-3">
                          <QuestionSource
                            question={item}
                            className="text-xs font-medium text-muted"
                          />
                          <button
                            onClick={() => remove(item.id)}
                            aria-label="Remover questão das favoritas"
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="h-4 w-4" /> Remover
                          </button>
                        </div>
                        <QuestionStem question={item} onZoom={setZoom} />
                        {Array.isArray(item.opts) && (
                          <div className="mt-6 space-y-2">
                            {item.opts.map((_, index) => (
                              <div
                                key={index}
                                className={`saved-option rounded-xl border text-sm ${Number.isInteger(item.userAnswer) && index === item.correct ? 'border-[var(--accent-line)] bg-[var(--accent-soft)]' : Number.isInteger(item.userAnswer) && index === item.userAnswer ? 'border-[color:rgba(180,84,84,0.3)] bg-[var(--danger-soft)]' : 'border-line bg-[var(--bg)]'}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => answer(item, index)}
                                  aria-pressed={item.userAnswer === index}
                                  className="answer-choice flex w-full items-start gap-3 p-3 text-left"
                                >
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line font-bold">
                                    {String.fromCharCode(65 + index)}
                                  </span>
                                  <QuestionOption
                                    question={item}
                                    index={index}
                                    className="flex-1 pt-1"
                                  />
                                </button>
                                <QuestionOptionZoom
                                  question={item}
                                  index={index}
                                  onZoom={setZoom}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        {Number.isInteger(item.userAnswer) && (
                          <div
                            className={`mt-5 rounded-xl border p-4 ${item.userAnswer === item.correct ? 'border-[var(--accent-line)] bg-[var(--accent-soft)]' : 'border-[color:rgba(180,84,84,0.3)] bg-[var(--danger-soft)]'}`}
                          >
                            <div className="flex items-center gap-2 font-semibold">
                              {item.userAnswer === item.correct ? (
                                <CheckCircle2 className="h-5 w-5 text-accent" />
                              ) : (
                                <XCircle className="h-5 w-5 text-[var(--danger)]" />
                              )}
                              {item.userAnswer === item.correct
                                ? 'Você acertou!'
                                : `Você marcou ${String.fromCharCode(65 + item.userAnswer)}; o gabarito é ${String.fromCharCode(65 + item.correct)}.`}
                            </div>
                            {item.explain && (
                              <React.Suspense
                                fallback={
                                  <p className="mt-2 whitespace-pre-line text-sm">
                                    {item.explain}
                                  </p>
                                }
                              >
                                <AIResponse
                                  text={item.explain}
                                  className="mt-2"
                                />
                              </React.Suspense>
                            )}
                          </div>
                        )}
                        {!Number.isInteger(item.userAnswer) && (
                          <p className="mt-4 text-sm text-muted">
                            Selecione uma alternativa para conferir sua
                            resposta.
                          </p>
                        )}
                        {!Number.isInteger(item.userAnswer) &&
                          Number.isInteger(item.correct) && (
                            <button
                              onClick={() =>
                                setRevealed((previous) => ({
                                  ...previous,
                                  [item.id]: true,
                                }))
                              }
                              className="mt-2 text-xs text-accent hover:underline"
                            >
                              Ver gabarito sem responder
                            </button>
                          )}
                        {revealed[item.id] &&
                          !Number.isInteger(item.userAnswer) && (
                            <p className="mt-2 text-sm font-semibold">
                              Gabarito: {String.fromCharCode(65 + item.correct)}
                            </p>
                          )}
                        <QuestionImageNotice question={item} className="mt-4" />
                        <div className="saved-actions mt-5 flex flex-wrap gap-3">
                          <button
                            onClick={() => explain(item)}
                            disabled={
                              explanations[item.id]?.pending ||
                              !Number.isInteger(item.correct) ||
                              !Array.isArray(item.opts)
                            }
                            className="btn btn-primary !min-h-10 !px-4 !py-2.5 text-sm disabled:opacity-50"
                          >
                            {explanations[item.id]?.pending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                            {explanations[item.id]?.pending
                              ? 'Gerando…'
                              : explanations[item.id]?.error
                                ? 'Tentar novamente'
                                : Number.isInteger(item.userAnswer) ||
                                    revealed[item.id]
                                  ? 'Gerar explicação com IA'
                                  : 'Pedir uma dica à IA'}
                          </button>
                          <button
                            onClick={() =>
                              onOpenChat?.(
                                buildQuestionContext(item, item.userAnswer, {
                                  reveal:
                                    Number.isInteger(item.userAnswer) ||
                                    Boolean(revealed[item.id]),
                                }),
                              )
                            }
                            className="btn btn-ghost !min-h-10 !px-4 !py-2.5 text-sm"
                          >
                            <MessageCircle className="h-4 w-4" /> Conversar com
                            o tutor
                          </button>
                        </div>
                        {explanations[item.id]?.error && (
                          <p
                            role="alert"
                            className="mt-3 text-sm text-[var(--danger)]"
                          >
                            {explanations[item.id].error}
                          </p>
                        )}
                        {explanations[item.id]?.text && (
                          <div
                            role="status"
                            className="mt-5 rounded-2xl border border-[var(--accent-line)] bg-[var(--accent-soft)] p-5 sm:p-6"
                          >
                            <div className="mb-4 flex items-center gap-3 border-b border-line pb-3 font-display font-semibold text-fg">
                              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--accent-line)] bg-[var(--bg-raised)]">
                                <Bot className="h-5 w-5 text-accent" />
                              </span>{' '}
                              Explicação do tutor
                            </div>
                            <React.Suspense
                              fallback={
                                <p className="whitespace-pre-line text-sm">
                                  {explanations[item.id].text}
                                </p>
                              }
                            >
                              <AIResponse text={explanations[item.id].text} />
                            </React.Suspense>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))
          ) : (
            <div className="saved-missing">
              <Search size={26} />
              <h2>Nenhuma questão encontrada</h2>
              <p>Tente outro termo ou selecione outra matéria.</p>
            </div>
          )}
        </>
      ) : (
        <div className="practice-config saved-start">
          <section className="saved-empty">
            <div className="saved-art" aria-hidden="true">
              <div>
                <Bookmark fill="currentColor" size={36} />
              </div>
              <span>
                <Star fill="currentColor" size={34} />
              </span>
            </div>
            <h2>Salve sua primeira questão</h2>
            <p>
              Toque na estrela de uma questão para guardá-la aqui e revisar
              depois.
            </p>
            <Link to="/quiz/Matemática" className="btn btn-primary">
              Explorar questões <ArrowUpRight size={17} />
            </Link>
          </section>
          <aside className="liquid-panel saved-links">
            <DockGlass />
            <h2>Onde encontrar questões</h2>
            <Link to="/quiz/Matemática">
              <span>
                <ListChecks illustrated />
              </span>
              <div>
                Questões<small>Pratique por matéria</small>
              </div>
              <ArrowUpRight size={18} />
            </Link>
            <Link to="/simulados">
              <span>
                <ClipboardCheck illustrated />
              </span>
              <div>
                Simulados<small>Resolva uma prova</small>
              </div>
              <ArrowUpRight size={18} />
            </Link>
          </aside>
        </div>
      )}
      <QuestionImageDialog image={zoom} onClose={() => setZoom(null)} />
    </main>
  )
}
