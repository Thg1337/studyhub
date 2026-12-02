import React from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Calculator, Globe, FlaskConical, Zap, Leaf, ArrowUpRight, Lightbulb, UsersRound } from 'lucide-react'
import { subjectIdentity } from '../lib/subjectIdentity.js'

const subjects = [
  { name: 'Matemática', icon: Calculator, desc: 'Álgebra, funções, geometria e estatística.' },
  { name: 'Física', icon: Zap, desc: 'Mecânica, termologia, óptica e eletricidade.' },
  { name: 'Química', icon: FlaskConical, desc: 'Atomística, físico-química e orgânica.' },
  { name: 'Biologia', icon: Leaf, desc: 'Ecologia, genética e fisiologia humana.' },
  { name: 'História', icon: Globe, desc: 'Brasil, mundo contemporâneo e atualidades.' },
  { name: 'Geografia', icon: Globe, desc: 'Solos, clima, população e organização do espaço.' },
  { name: 'Filosofia', icon: Lightbulb, desc: 'Ética, política, conhecimento e pensamento filosófico.', generated: true },
  { name: 'Sociologia', icon: UsersRound, desc: 'Cultura, cidadania, trabalho e relações sociais.', generated: true },
  { name: 'Português', icon: BookOpen, desc: 'Interpretação de texto, gramática e redação.' }
]

export default function SubjectCards() {
  return (
    <section id="materias" className="mx-auto max-w-7xl scroll-mt-24 px-6 pb-20 pt-10 sm:pb-24 sm:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8" data-reveal>
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            Matérias
          </p>
          <h2 className="display-title mt-4 max-w-xl font-display text-3xl font-bold sm:text-4xl md:text-5xl">
            Abra uma matéria.
          </h2>
        </div>
        <p className="body-copy max-w-xs text-sm leading-relaxed text-muted">
          Matérias do ENEM com aulas, questões e revisão espaçada no mesmo lugar.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((subject) => (
          <article key={subject.name} data-reveal className={`subject-card subject-card--${subjectIdentity[subject.name].tone} group`}>
            <div className="subject-card-cover" aria-hidden="true">
              <span className="subject-card-mark">{subjectIdentity[subject.name].mark}</span>
              <subject.icon className="subject-card-icon" />
            </div>
            <p className="subject-card-kicker">Caderno de estudo</p>
            <h3 className="mt-2 font-display text-2xl font-bold tracking-tight">{subject.name}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{subject.desc}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Link to={`/quiz/${encodeURIComponent(subject.name)}?estudo=${subject.generated ? 'gerar' : 'treino'}${subject.generated ? `&topic=${encodeURIComponent(subject.name)}` : ''}`} className="btn btn-ghost" aria-label={`Praticar ${subject.name}`}>
                {subject.generated ? 'Gerar questões' : 'Praticar'}
              </Link>
              <Link to={`/explore?topic=${encodeURIComponent(subject.name)}`} className="subject-cta min-h-11" aria-label={`Explorar ${subject.name}`}>
                Explorar matéria <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
