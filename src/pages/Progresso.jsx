import DockGlass from '../components/DockGlass.jsx'
import React from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Clock3,
  Flame,
  Target,
  TrendingUp,
  ChartNoAxesCombined,
  Layers,
  Download,
  Upload,
  Compass,
  BookOpen,
  ListChecks,
} from '../components/Glyphs.jsx'
import {
  getDashboard,
  getProgress,
  getStreak,
  setDailyGoal,
  todayCount,
  todayFlashcardCount,
} from '../lib/progress.js'
import { exportStudyData, prepareStudyImport } from '../lib/dataTransfer.js'
import { reviewQuestions, studySubjects } from '../lib/studySession.js'
import { dueFlashcardIds, readFlashcards } from '../lib/flashcards.js'
import { getAll } from '../lib/spaced.js'
import useModalFocus from '../lib/useModalFocus.js'
import { useToast } from '../components/Toast.jsx'

const subjectsByExamArea = new Map([
  ['Ciências da Natureza', 'Biologia'],
  ['Ciências Humanas', 'História'],
  ['Linguagens', 'Português'],
])

const formatTime = (milliseconds) => {
  const minutes = Math.round(milliseconds / 60000)
  if (!minutes) return '—'
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}h ${minutes % 60}min`
    : `${minutes} min`
}

export default function Progresso() {
  const [progress, setProgress] = React.useState(getProgress)
  const [dashboard, setDashboard] = React.useState(getDashboard)
  const [goal, setGoal] = React.useState(progress.goal)
  const [prepared, setPrepared] = React.useState(null)
  const [reading, setReading] = React.useState(false)
  const [backupError, setBackupError] = React.useState('')
  const fileInputRef = React.useRef(null)
  const backupDialogRef = React.useRef(null)
  const cancelBackupRef = React.useRef(null)
  const toast = useToast()
  useModalFocus(Boolean(prepared), backupDialogRef, cancelBackupRef, () =>
    setPrepared(null),
  )
  const max = Math.max(...dashboard.week.map((day) => day.count), 1)
  const dueQuestions = reviewQuestions()
  const dueCards = dueFlashcardIds(readFlashcards(), getAll()).size
  const weaker = dashboard.bySubject
    .filter(
      (item) =>
        item.total >= 5 &&
        item.rate < 100 &&
        (studySubjects.includes(item.subject) ||
          subjectsByExamArea.has(item.subject)),
    )
    .sort((a, b) => a.rate - b.rate || b.total - a.total)[0]
  const suggestedSubject =
    subjectsByExamArea.get(weaker?.subject) || weaker?.subject
  const nextAction = dueQuestions.length
    ? {
        href: '/quiz/Matemática?estudo=revisao',
        label: 'Revisar questões',
        description:
          dueQuestions.length === 1
            ? 'Uma questão voltou para a fila de revisão.'
            : `${dueQuestions.length} questões voltaram para a fila de revisão.`,
      }
    : dueCards
      ? {
          href: '/flashcards?revisao=pendentes',
          label: 'Revisar flashcards',
          description:
            dueCards === 1
              ? 'Um flashcard está pronto para revisão.'
              : `${dueCards} flashcards estão prontos para revisão.`,
        }
      : weaker
        ? {
            href: `/quiz/${encodeURIComponent(suggestedSubject)}?estudo=treino`,
            label: `Praticar ${suggestedSubject}`,
            description: `Você acertou ${weaker.correct} de ${weaker.total} questões em ${weaker.subject}.`,
          }
        : {
            href: '/quiz/Matemática?estudo=treino',
            label: 'Escolher um treino',
            description: 'Pratique com questões do ENEM por assunto.',
          }

  const readBackup = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setReading(true)
    setBackupError('')
    try {
      setPrepared(await prepareStudyImport(file))
    } catch (error) {
      toast(error.message || 'Não foi possível ler o backup.', 'error')
    } finally {
      setReading(false)
    }
  }

  const applyBackup = () => {
    try {
      prepared.apply()
      const updated = getProgress()
      setProgress(updated)
      setGoal(updated.goal)
      setDashboard(getDashboard())
      setPrepared(null)
      toast('Backup importado. Painel atualizado.', 'success')
    } catch (error) {
      setBackupError(error.message || 'Não foi possível importar o backup.')
    }
  }

  const daily = todayCount(progress)
  const percent = Math.min(100, Math.floor((daily * 100) / progress.goal))
  const streak = getStreak(progress)
  const weekly = dashboard.week.reduce((total, day) => total + day.count, 0)
  return (
    <main className="app-page question-studio studio-home track-studio">
      <header className="practice-heading">
        <div className="practice-identity">
          <span className="practice-mark" aria-hidden="true">
            <ChartNoAxesCombined illustrated size={34} />
          </span>
          <div>
            <p className="page-kicker">Meu progresso</p>
            <h1>Painel de estudos</h1>
          </div>
        </div>
        <div className="track-streak">
          <Flame size={21} />
          {streak} {streak === 1 ? 'dia' : 'dias'} de sequência
        </div>
      </header>
      <section
        aria-labelledby="next-study-title"
        className="track-next liquid-panel"
      >
        <DockGlass />
        <span aria-hidden="true">
          <Compass illustrated size={25} />
        </span>
        <div>
          <h2 id="next-study-title">Próxima atividade</h2>
          <p>{nextAction.description}</p>
        </div>
        <Link to={nextAction.href} className="btn btn-primary">
          {nextAction.label}
          <ArrowRight size={17} />
        </Link>
      </section>
      <div className="practice-config track-layout">
        <section className="track-week">
          <h2>Atividade da semana</h2>
          <p>
            <strong>{weekly}</strong>{' '}
            {weekly === 1 ? 'questão respondida' : 'questões respondidas'} nos
            últimos 7 dias
          </p>
          <ul aria-label="Questões respondidas nos últimos sete dias">
            {dashboard.week.map((day, index) => (
              <li key={day.key}>
                <div aria-hidden="true" className="track-column">
                  {day.count > 0 ? (
                    <div
                      className="study-chart-bar bar-grow-y"
                      style={{
                        height: (day.count / max) * 100 + '%',
                        '--bar-delay': index * 30 + 'ms',
                      }}
                    >
                      <span>{day.count}</span>
                    </div>
                  ) : (
                    <span>0</span>
                  )}
                </div>
                <span>
                  {day.label}
                  <span className="sr-only">
                    , {day.count} {day.count === 1 ? 'questão' : 'questões'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="track-goal liquid-panel">
          <DockGlass />
          <h2>Meta diária</h2>
          <div className="track-today">
            <div
              className="track-ring"
              role="progressbar"
              aria-label="Meta de hoje"
              aria-valuenow={percent}
            >
              <svg viewBox="0 0 80 80" aria-hidden="true">
                <circle cx="40" cy="40" r="36" />
                <circle
                  cx="40"
                  cy="40"
                  r="36"
                  pathLength="100"
                  strokeDasharray="100"
                  strokeDashoffset={100 - percent}
                />
              </svg>
              {percent}%
            </div>
            <div>
              <strong>
                {daily} de {progress.goal}{' '}
                {progress.goal === 1 ? 'questão' : 'questões'} hoje
              </strong>
              <p>
                <Layers size={15} />
                {todayFlashcardCount(progress)}{' '}
                {todayFlashcardCount(progress) === 1
                  ? 'flashcard revisado hoje'
                  : 'flashcards revisados hoje'}
              </p>
            </div>
          </div>
          <form
            className="track-form"
            onSubmit={(event) => {
              event.preventDefault()
              const updated = setDailyGoal(goal)
              setProgress(updated)
              setGoal(updated.goal)
            }}
          >
            <label className="text-sm">
              Questões por dia{' '}
              <input
                aria-label="Meta diária de questões"
                type="number"
                min="1"
                max="200"
                required
                value={goal}
                onChange={(event) => setGoal(event.target.value)}
                className="ml-1 w-16 rounded-lg border border-line bg-transparent px-2 py-2"
              />
            </label>
            <button className="btn btn-ghost !px-3 !py-2 text-sm">
              Salvar meta
            </button>
          </form>
        </section>
      </div>
      {dashboard.total > 0 && (
        <section
          aria-label="Indicadores de desempenho"
          className="track-metrics"
        >
          {[
            {
              icon: Target,
              label: 'Questões respondidas',
              value: dashboard.total,
              detail: `${dashboard.correct} ${dashboard.correct === 1 ? 'acerto' : 'acertos'}`,
            },
            {
              icon: TrendingUp,
              label: 'Taxa de acerto',
              value: dashboard.total ? `${dashboard.rate}%` : '—',
              detail: 'em todas as matérias',
            },
            {
              icon: Clock3,
              label: 'Tempo registrado',
              value: formatTime(dashboard.durationMs),
              detail: 'em questões',
            },
          ].map(({ icon: Icon, label, value, detail }) => (
            <article key={label} className="min-w-0">
              <Icon className="mb-2 h-5 w-5 text-accent" aria-hidden="true" />
              <p className="text-sm text-muted">{label}</p>
              <p className="mt-1 font-display text-3xl font-bold">{value}</p>
              <p className="mt-1 text-xs text-faint">{detail}</p>
            </article>
          ))}
        </section>
      )}

      <section className="track-subjects">
        <div className="track-row">
          <h2>Desempenho por matéria</h2>
          <Link to="/quiz/Matemática?estudo=erros" className="btn btn-ghost">
            <BookOpen size={17} />
            Abrir caderno de erros
          </Link>
        </div>
        {dashboard.bySubject.length ? (
          <ul>
            {[...dashboard.bySubject]
              .sort((a, b) => b.total - a.total)
              .map((item) => (
                <li key={item.subject}>
                  <strong>{item.subject}</strong>
                  <div className="track-line">
                    <div
                      className="bar-grow-x"
                      style={{ width: item.rate + '%' }}
                    />
                  </div>
                  <span>
                    {item.correct}/{item.total} · <b>{item.rate}%</b>
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="track-empty">
            <ListChecks size={22} />
            Responda questões nos treinos ou simulados para ver sua taxa de
            acerto por matéria.
          </p>
        )}
      </section>
      <section className="track-row track-backup">
        <div>
          <h2>Seus dados</h2>
          <p>
            Salve ou restaure seu progresso, questões salvas, revisões,
            flashcards e simulados.
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={() => {
              try {
                exportStudyData()
              } catch (error) {
                toast(
                  error.message || 'Não foi possível exportar os dados.',
                  'error',
                )
              }
            }}
            className="btn btn-ghost"
          >
            <Download size={16} />
            Exportar dados
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={reading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            {reading ? 'Lendo arquivo…' : 'Importar dados'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Arquivo de backup"
            className="hidden"
            onChange={readBackup}
          />
        </div>
      </section>
      {prepared && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 px-4 py-6 backdrop-blur-[2px]">
          <section
            ref={backupDialogRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="backup-title"
            aria-describedby="backup-description"
            className="max-h-full w-full max-w-lg overflow-auto rounded-2xl border border-line bg-[var(--bg-raised)] p-5 text-fg shadow-[var(--shadow-soft)] sm:p-6"
          >
            <h2 id="backup-title" className="font-display text-2xl font-bold">
              Revisar importação
            </h2>
            <p id="backup-description" className="mt-2 text-sm text-muted">
              Exportado em{' '}
              {new Date(prepared.exportedAt).toLocaleString('pt-BR')}. Confirmar
              substitui os dados locais pelos valores do arquivo.
            </p>
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr>
                  <th scope="col" className="pb-2">
                    Dado
                  </th>
                  <th scope="col" className="px-2 pb-2">
                    Atual
                  </th>
                  <th scope="col" className="pb-2">
                    Arquivo
                  </th>
                </tr>
              </thead>
              <tbody>
                {prepared.sections.map(({ label, current, incoming }) => (
                  <tr key={label} className="border-t border-line">
                    <th scope="row" className="py-2 font-normal">
                      {label}
                    </th>
                    <td className="px-2 py-2">{current}</td>
                    <td className="py-2">{incoming ?? 'Manter atual'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {backupError && (
              <p role="alert" className="mt-4 text-sm text-[var(--danger)]">
                {backupError}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                ref={cancelBackupRef}
                onClick={() => setPrepared(null)}
                className="btn btn-ghost"
              >
                Cancelar
              </button>
              <button onClick={applyBackup} className="btn btn-primary">
                Substituir dados
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
