import React from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Target,
  CheckCheck,
  LayoutDashboard,
  CalendarDays,
  Flame,
} from './Glyphs.jsx'
import { Link } from 'react-router-dom'
import DockGlass from './DockGlass.jsx'
import StudyIcon from './StudyIcon.jsx'
import { readExamDraft } from '../lib/examStorage.js'
import { readQuizDrafts, reviewQuestions } from '../lib/studyDraft.js'
import {
  getDashboard,
  getProgress,
  getStreak,
  todayCount,
} from '../lib/progress.js'

export default function Hero() {
  const exam = readExamDraft()
  const { practice, review } = readQuizDrafts()
  const due = reviewQuestions().length
  const progress = getProgress()
  const dashboard = getDashboard()
  const today = todayCount(progress)
  const streak = getStreak(progress)
  const next = exam
    ? {
        to: '/simulados',
        title: 'Seu simulado está em andamento.',
        label: 'Continuar simulado',
        note: 'Retome as questões do ponto em que parou.',
        icon: 'exam',
      }
    : practice
      ? {
          to: '/quiz/Geral?estudo=continuar-pratica',
          title: 'Continue sua prática.',
          label: 'Continuar prática',
          note: 'Suas respostas estão salvas. Continue de onde parou.',
          icon: 'questions',
        }
      : review
        ? {
            to: '/quiz/Geral?estudo=continuar-revisao',
            title: 'Retome sua revisão.',
            label: 'Continuar revisão',
            note: 'Volte às questões que precisam de mais atenção.',
            icon: 'cards',
          }
        : due
          ? {
              to: '/quiz/Matemática?estudo=revisao',
              title: 'É hora de revisar.',
              label: `Revisar ${due} ${due === 1 ? 'questão' : 'questões'}`,
              note: 'Há questões prontas para sua próxima revisão.',
              icon: 'cards',
            }
          : {
              to: '/quiz/Matemática',
              title: 'Pratique para o ENEM',
              label: 'Começar a estudar',
              note: 'Escolha um assunto, resolva questões e confira a explicação de cada resposta.',
              icon: 'questions',
            }

  const remaining = Math.max(0, progress.goal - today)
  const date = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())
  return (
    <>
      <header className="practice-heading dashboard-welcome">
        <div className="practice-identity">
          <span className="practice-mark" aria-hidden="true">
            <LayoutDashboard illustrated size={32} />
          </span>
          <div>
            <p className="page-kicker">Início</p>
            <h1>Seu espaço de estudo</h1>
          </div>
        </div>
        <p className="home-date">
          <CalendarDays size={18} />
          {date}
        </p>
      </header>
      <div className="practice-config home-overview">
        <section className="home-practice">
          <div className="home-copy">
            <span>
              <StudyIcon name={next.icon} size={18} />
              Prática do dia
            </span>
            <h2>{next.title}</h2>
            <p>{next.note}</p>
            <div className="home-actions">
              <Link to={next.to} className="btn btn-primary">
                {next.label}
                <ArrowRight size={17} />
              </Link>
              <a href="#materias" className="btn btn-ghost">
                Escolher matéria
              </a>
            </div>
          </div>
          <div className="home-art" aria-hidden="true">
            <img width="340" height="330" src="/study-star.svg" alt="" />
          </div>
        </section>
        <section
          className="home-summary liquid-panel"
          aria-label="Resumo do estudo"
        >
          <DockGlass />
          <Link
            to="/progresso"
            className="home-goal"
            aria-label={`Meta do dia: ${today} de ${progress.goal} questões. Ver progresso`}
          >
            <div>
              <h2>Meta de hoje</h2>
              <ArrowUpRight size={18} />
            </div>
            <p>
              <strong>
                {today} / {progress.goal}
              </strong>{' '}
              {progress.goal === 1 ? 'questão' : 'questões'}
            </p>
            <div className="home-bar">
              <span
                style={{
                  width: Math.min(100, (today / progress.goal) * 100) + '%',
                }}
              />
            </div>
            <small>
              {remaining === 0
                ? 'Meta concluída'
                : remaining === 1
                  ? 'Falta 1 questão'
                  : `Faltam ${remaining} questões`}
            </small>
          </Link>
          <div className="home-stats">
            {[
              {
                icon: CheckCheck,
                label: 'Questões respondidas',
                value: dashboard.total,
                detail: 'Histórico salvo',
              },
              {
                icon: Target,
                label: 'Taxa de acertos',
                value: dashboard.total ? `${dashboard.rate}%` : '—',
                detail: dashboard.total
                  ? `${dashboard.correct} respostas corretas`
                  : 'Disponível após a primeira resposta',
              },
              {
                icon: Flame,
                label: 'Dias de constância',
                value: streak,
                detail:
                  streak === 1
                    ? '1 dia de estudo seguido'
                    : `${streak} dias de estudo seguidos`,
              },
            ].map(({ icon: Icon, label, value, detail }) => (
              <Link to="/progresso" key={label} className="dashboard-metric">
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
                <strong>{value}</strong>
                <span className="sr-only">{detail}</span>
              </Link>
            ))}
          </div>
          <Link className="home-report" to="/progresso">
            Ver meu progresso <ArrowRight size={16} />
          </Link>
        </section>
      </div>
    </>
  )
}
