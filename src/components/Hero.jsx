import React from 'react'
import { ArrowRight, Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { readExamDraft } from '../lib/examStorage.js'
import { readQuizDrafts, reviewQuestions } from '../lib/studyDraft.js'

const facts = [
  ['Simulados por dia', '1º e 2º dia do ENEM'],
  ['Até 180 questões', 'no simulado de treino'],
  ['100% gratuito', 'sem cadastro']
]

const options = [
  { key: 'A', text: 'R$ 135,00' },
  { key: 'B', text: 'R$ 140,00' },
  { key: 'C', text: 'R$ 150,00', correct: true },
  { key: 'D', text: 'R$ 160,00' }
]

let hasShownHero = false

function QuestionPreview() {
  return (
    <div className="hero-preview reveal relative" style={{ '--reveal-delay': '160ms' }}>
      <div className="preview">
        <div className="preview-bar">
          <span className="inline-flex items-center gap-2">
            <span className="preview-dots" aria-hidden="true"><i /><i /><i /></span>
            Prática · Matemática
          </span>
          <span className="text-faint">Exemplo</span>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-faint">
            <span>Questão comentada</span>
          </div>

          <p className="mt-4 text-[0.95rem] leading-relaxed text-fg">
            Uma loja vende um produto por R$ 120,00. No mês seguinte, o preço sobe 25%.
            Qual é o novo preço?
          </p>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {options.map((option) => (
              <div key={option.key} className={`opt ${option.correct ? 'opt-correct' : ''}`}>
                <span className="opt-key">{option.key}</span>
                <span className="flex-1">{option.text}</span>
                {option.correct && <Check className="h-3.5 w-3.5 text-accent" />}
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-line bg-surface p-3.5">
            <p className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-accent">
              <Check className="h-3.5 w-3.5" /> Correto
            </p>
            <p className="mt-1.5 text-[0.8rem] leading-relaxed text-muted">
              25% de 120 = 30. Somando ao valor original: 120 + 30 = R$ 150,00.
            </p>
          </div>
        </div>
      </div>

    </div>
  )
}

export default function Hero() {
  const playEntrance = !hasShownHero
  React.useEffect(() => { hasShownHero = true }, [])
  const exam = readExamDraft()
  const { practice, review } = readQuizDrafts()
  const due = reviewQuestions().length
  const next = exam ? { to: '/simulados', label: 'Continuar simulado' }
    : practice ? { to: '/quiz/Geral?estudo=continuar-pratica', label: 'Continuar meu treino' }
    : review ? { to: '/quiz/Geral?estudo=continuar-revisao', label: 'Continuar minha revisão' }
    : due ? { to: '/quiz/Matemática?estudo=revisao', label: `Revisar ${due} ${due === 1 ? 'questão' : 'questões'}` }
    : { to: '/quiz/Matemática?estudo=treino', label: 'Praticar questões do ENEM' }
  return (
    <section className={`relative overflow-hidden pb-12 pt-28 sm:pb-16 lg:pt-36 ${playEntrance ? '' : 'hero-seen'}`}>
      <div className="hero-paper-lines" aria-hidden="true" />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-14 px-6 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
        <div>
          <p className="eyebrow reveal" style={{ '--reveal-delay': '0ms' }}>
            <span className="eyebrow-dot" aria-hidden="true" />
            Seu espaço de estudo para o ENEM
          </p>

          <h1 className="display-title mt-5 font-display text-[clamp(2.05rem,4.7vw,3.9rem)] font-bold">
            <span className="reveal block" style={{ '--reveal-delay': '70ms' }}>Pratique. Entenda.</span>
            <span className="reveal block" style={{ '--reveal-delay': '140ms' }}>
              <span className="text-accent">Volte melhor.</span>
            </span>
          </h1>

          <p className="reveal body-copy mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg" style={{ '--reveal-delay': '210ms' }}>
            Questões reais do ENEM, correções que mostram o caminho e revisão dos seus erros.
            Seu progresso fica salvo neste navegador.
          </p>

          <div className="reveal mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center" style={{ '--reveal-delay': '280ms' }}>
            <Link to={next.to} className="btn btn-primary !whitespace-normal w-full sm:w-auto">
              {next.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {!exam && !practice && !review && !due && <a href="#materias" className="btn btn-ghost w-full sm:w-auto">Escolher matéria</a>}
          </div>

          <p className="reveal mt-4 text-sm text-muted" style={{ '--reveal-delay': '310ms' }}>
            Quer variar o treino?{' '}
            <Link to="/quiz/Geral?estudo=gerar" className="home-ai-link">Gerar questões com IA <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          </p>

          <dl className="reveal mt-10 grid grid-cols-3 gap-4 border-t border-line pt-6 sm:flex sm:flex-wrap sm:gap-x-8 sm:gap-y-4" style={{ '--reveal-delay': '350ms' }}>
            {facts.map(([term, detail]) => (
              <div key={term}>
                <dt className="font-display text-sm font-semibold text-fg">{term}</dt>
                <dd className="mt-0.5 text-xs text-faint">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>

        <QuestionPreview />
      </div>
    </section>
  )
}
