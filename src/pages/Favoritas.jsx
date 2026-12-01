import React from 'react'
import StudyPageHeader from '../components/StudyPageHeader.jsx'
import { Link } from 'react-router-dom'
import { Bot, CheckCircle2, Loader2, MessageCircle, Search, Sparkles, Star, Trash2, XCircle } from 'lucide-react'
import { getFavorites, removeFavorite, updateFavoriteAnswer } from '../lib/favorites.js'
import { askAI } from '../lib/ai.js'
import { QuestionImageDialog, QuestionImageNotice, QuestionOption, QuestionOptionZoom, QuestionSource, QuestionStem } from '../components/QuestionContent.jsx'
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
  const subjects = React.useMemo(() => [...new Set(favorites.map(groupName))].sort((a, b) => a.localeCompare(b, 'pt-BR')), [favorites])
  const filtered = React.useMemo(() => favorites.filter((item) => (!subject || groupName(item) === subject) &&
    `${item.q || ''} ${item.topic || ''} ${groupName(item)}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))), [favorites, search, subject])
  const groups = React.useMemo(() => Object.groupBy
    ? Object.groupBy(filtered, groupName)
    : filtered.reduce((acc, item) => { (acc[groupName(item)] ||= []).push(item); return acc }, {}), [filtered])

  const remove = (id) => {
    requestVersions.current.delete(id)
    removeFavorite(id)
    setFavorites(getFavorites())
  }

  const answer = (item, index) => {
    requestVersions.current.delete(item.id)
    updateFavoriteAnswer(item.id, index)
    setFavorites(getFavorites())
    setExplanations((previous) => { const next = { ...previous }; delete next[item.id]; return next })
  }

  const explain = async (item) => {
    if (requestVersions.current.has(item.id)) return
    const request = Symbol()
    requestVersions.current.set(item.id, request)
    const selected = item.userAnswer
    const reveal = Number.isInteger(selected) || Boolean(revealed[item.id])
    setExplanations((previous) => ({ ...previous, [item.id]: { pending: true } }))
    try {
      const system = !reveal ? 'Você é um tutor do ENEM. Dê uma dica útil e um primeiro passo, sem revelar o gabarito.' : Number.isInteger(selected)
        ? selected === item.correct
          ? 'Você é um tutor do ENEM. Explique por que a resposta do aluno está correta, com raciocínio passo a passo e uma dica de fixação. Use apenas os dados fornecidos.'
          : 'Você é um tutor do ENEM. Explique de forma gentil e personalizada por que a alternativa que o aluno escolheu está errada e por que o gabarito está correto. Mostre o raciocínio passo a passo; não invente informações.'
        : 'Você é um tutor do ENEM. Explique em passos curtos como chegar à resposta da questão.'
      const response = await askAI([
        { role: 'system', content: `${system} Você recebe apenas texto; não analisa imagens. Se a imagem for essencial, reconheça a limitação e peça ao aluno para descrevê-la. Organize a resposta com título breve, passos numerados e conclusão. Use Markdown simples e coloque fórmulas entre $...$ ou $$...$$. Confira contas e desigualdades antes de concluir; se faltarem dados, diga isso. Não use comandos LaTeX fora das fórmulas.` },
        { role: 'user', content: buildQuestionContext(item, selected, { reveal }) }
      ], { max_tokens: 1200, temperature: 0.3 })
      if (requestVersions.current.get(item.id) === request) {
        setExplanations((previous) => ({ ...previous, [item.id]: { text: response } }))
      }
    } catch (error) {
      if (requestVersions.current.get(item.id) === request) {
        setExplanations((previous) => ({ ...previous, [item.id]: { error: error.message } }))
      }
    } finally {
      if (requestVersions.current.get(item.id) === request) requestVersions.current.delete(item.id)
    }
  }

  return <main className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
    <StudyPageHeader description={`${favorites.length} ${favorites.length === 1 ? 'questão salva' : 'questões salvas'} neste navegador.`}>
      Questões <span className="text-gradient">favoritas</span>
    </StudyPageHeader>

    {favorites.length > 0 ? <>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row">
        <label className="glass flex min-w-0 flex-1 items-center gap-2 rounded-xl px-4">
          <Search className="h-4 w-4 shrink-0 text-gray-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar nas favoritas" aria-label="Buscar nas favoritas"
            className="w-full bg-transparent py-3 outline-none" />
        </label>
        <select value={subject} onChange={(event) => setSubject(event.target.value)} aria-label="Filtrar por matéria"
          className="glass rounded-xl bg-transparent px-4 py-3">
          <option value="" className="bg-ink-900 text-white">Todas as matérias</option>
          {subjects.map((name) => <option key={name} value={name} className="bg-ink-900 text-white">{name}</option>)}
        </select>
      </div>
      {filtered.length ? Object.entries(groups).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([name, items]) =>
        <section key={name} className="mb-10">
          <h2 className="mb-4 flex items-center gap-2 font-display text-xl font-semibold">
            <span className="h-2 w-2 rounded-full bg-neon-cyan" /> {name} <span className="text-sm font-normal text-gray-500 dark:text-white/50">({items.length})</span>
          </h2>
          <div className="space-y-4">
            {items.map((item) => <article key={item.id} data-reveal className="study-card">
              <div className="mb-5 flex items-center justify-between gap-3">
                <QuestionSource question={item} className="text-xs font-medium text-muted" />
                <button onClick={() => remove(item.id)} aria-label="Remover questão das favoritas"
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-rose-500 hover:bg-rose-500/10">
                  <Trash2 className="h-4 w-4" /> Remover
                </button>
              </div>
              <QuestionStem question={item} onZoom={setZoom} />
              {Array.isArray(item.opts) && <div className="mt-6 space-y-2">
                {item.opts.map((_, index) => <div key={index}
                  className={`rounded-xl border p-3 text-sm ${Number.isInteger(item.userAnswer) && index === item.correct ? 'border-emerald-500/50 bg-emerald-500/10' : Number.isInteger(item.userAnswer) && index === item.userAnswer ? 'border-rose-500/50 bg-rose-500/10' : 'border-gray-200 bg-gray-100/40 dark:border-white/10 dark:bg-white/5'}`}>
                  <button type="button" onClick={() => answer(item, index)} aria-pressed={item.userAnswer === index}
                    className="flex w-full items-start gap-3 rounded-lg text-left">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line font-bold">{String.fromCharCode(65 + index)}</span>
                    <QuestionOption question={item} index={index} className="flex-1 pt-1" />
                  </button>
                  <QuestionOptionZoom question={item} index={index} onZoom={setZoom} />
                </div>)}
              </div>}
              {Number.isInteger(item.userAnswer) && <div className={`mt-5 rounded-xl border p-4 ${item.userAnswer === item.correct ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-rose-500/40 bg-rose-500/10'}`}>
                <div className="flex items-center gap-2 font-semibold">
                  {item.userAnswer === item.correct ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : <XCircle className="h-5 w-5 text-rose-500" />}
                  {item.userAnswer === item.correct ? 'Você acertou!' : `Você marcou ${String.fromCharCode(65 + item.userAnswer)}; o gabarito é ${String.fromCharCode(65 + item.correct)}.`}
                </div>
                {item.explain && <React.Suspense fallback={<p className="mt-2 whitespace-pre-line text-sm">{item.explain}</p>}>
                  <AIResponse text={item.explain} className="mt-2" />
                </React.Suspense>}
              </div>}
              {!Number.isInteger(item.userAnswer) && <p className="mt-4 text-sm text-gray-500 dark:text-white/60">Selecione uma alternativa para conferir sua resposta.</p>}
              {!Number.isInteger(item.userAnswer) && Number.isInteger(item.correct) && <button onClick={() => setRevealed((previous) => ({ ...previous, [item.id]: true }))} className="mt-2 text-xs text-neon-cyan hover:underline">Ver gabarito sem responder</button>}
              {revealed[item.id] && !Number.isInteger(item.userAnswer) && <p className="mt-2 text-sm font-semibold">Gabarito: {String.fromCharCode(65 + item.correct)}</p>}
              <QuestionImageNotice question={item} className="mt-4" />
              <div className="mt-5 flex flex-wrap gap-3">
                <button onClick={() => explain(item)} disabled={explanations[item.id]?.pending || !Number.isInteger(item.correct) || !Array.isArray(item.opts)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-neon-cyan to-neon-violet px-4 py-2.5 text-sm font-semibold text-ink-950 disabled:opacity-50">
                  {explanations[item.id]?.pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  {explanations[item.id]?.pending ? 'Gerando…' : explanations[item.id]?.error ? 'Tentar novamente' : Number.isInteger(item.userAnswer) || revealed[item.id] ? 'Gerar explicação com IA' : 'Pedir uma dica à IA'}
                </button>
                <button onClick={() => onOpenChat?.(buildQuestionContext(item, item.userAnswer, { reveal: Number.isInteger(item.userAnswer) || Boolean(revealed[item.id]) }))} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-sm font-semibold">
                  <MessageCircle className="h-4 w-4" /> Conversar com o tutor
                </button>
              </div>
              {explanations[item.id]?.error && <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">{explanations[item.id].error}</p>}
              {explanations[item.id]?.text && <div role="status" className="mt-5 rounded-2xl border border-neon-violet/30 bg-neon-violet/10 p-5 sm:p-6">
                <div className="mb-4 flex items-center gap-3 border-b border-line pb-3 font-display font-semibold"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-neon-violet/15"><Bot className="h-5 w-5 text-neon-violet" /></span> Explicação do tutor</div>
                <React.Suspense fallback={<p className="whitespace-pre-line text-sm">{explanations[item.id].text}</p>}>
                  <AIResponse text={explanations[item.id].text} />
                </React.Suspense>
              </div>}
            </article>)}
          </div>
        </section>
      ) : <p className="glass rounded-2xl p-8 text-center text-gray-600 dark:text-white/60">Nenhuma questão corresponde à busca.</p>}
    </> : <div className="study-card text-center">
      <Star className="mx-auto mb-4 h-9 w-9 text-neon-cyan" />
      <h2 className="font-display text-xl font-bold">Sua coleção ainda está vazia</h2>
      <p className="mt-2 text-gray-600 dark:text-white/60">Toque na estrela de uma questão para guardá-la aqui.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/quiz/Matemática" className="btn btn-primary">Ir para Prática</Link>
        <Link to="/simulados" className="btn btn-ghost">Ver Simulados</Link>
      </div>
    </div>}

    <QuestionImageDialog image={zoom} onClose={() => setZoom(null)} />
  </main>
}
