import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, Flame, Target, TrendingUp } from 'lucide-react'
import StudyPageHeader from '../components/StudyPageHeader.jsx'
import { getDashboard, getProgress, getStreak, setDailyGoal, todayCount, todayFlashcardCount } from '../lib/progress.js'
import { exportStudyData, prepareStudyImport } from '../lib/dataTransfer.js'
import { reviewQuestions, studySubjects } from '../lib/studySession.js'
import { dueFlashcardIds, readFlashcards } from '../lib/flashcards.js'
import { getAll } from '../lib/spaced.js'
import useModalFocus from '../lib/useModalFocus.js'
import { useToast } from '../components/Toast.jsx'

const subjectsByExamArea = new Map([
  ['Ciências da Natureza', 'Biologia'],
  ['Ciências Humanas', 'História'],
  ['Linguagens', 'Português']
])

const formatTime = (milliseconds) => {
  const minutes = Math.round(milliseconds / 60000)
  if (!minutes) return '—'
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}min` : `${minutes} min`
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
  useModalFocus(Boolean(prepared), backupDialogRef, cancelBackupRef, () => setPrepared(null))
  const max = Math.max(...dashboard.week.map((day) => day.count), 1)
  const dueQuestions = reviewQuestions()
  const dueCards = dueFlashcardIds(readFlashcards(), getAll()).size
  const weaker = dashboard.bySubject.filter((item) => item.total >= 5 && item.rate < 100 &&
      (studySubjects.includes(item.subject) || subjectsByExamArea.has(item.subject)))
    .sort((a, b) => a.rate - b.rate || b.total - a.total)[0]
  const suggestedSubject = subjectsByExamArea.get(weaker?.subject) || weaker?.subject
  const nextAction = dueQuestions.length ? {
    href: '/quiz/Matemática?estudo=revisao',
    label: 'Revisar questões',
    description: dueQuestions.length === 1 ? 'Uma questão voltou para a fila de revisão.' : `${dueQuestions.length} questões voltaram para a fila de revisão.`
  } : dueCards ? {
    href: '/flashcards?revisao=pendentes',
    label: 'Revisar flashcards',
    description: dueCards === 1 ? 'Um flashcard está pronto para revisão.' : `${dueCards} flashcards estão prontos para revisão.`
  } : weaker ? {
    href: `/quiz/${encodeURIComponent(suggestedSubject)}?estudo=treino`,
    label: `Praticar ${suggestedSubject}`,
    description: `Você acertou ${weaker.correct} de ${weaker.total} questões em ${weaker.subject}.`
  } : { href: '/quiz/Matemática?estudo=treino', label: 'Escolher um treino', description: 'Pratique com questões do ENEM por assunto.' }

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

  return <main className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
    <StudyPageHeader description="Acompanhe suas respostas e revisões neste navegador.">
      Painel de <span className="text-gradient">estudos</span>
    </StudyPageHeader>
    <section aria-labelledby="next-study-title" className="study-card study-card-action mb-4 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 id="next-study-title" className="font-display text-xl font-semibold">Próxima atividade</h2>
        <p className="mt-1 text-sm text-muted">{nextAction.description}</p>
      </div>
      <Link to={nextAction.href} className="btn btn-primary">{nextAction.label}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </section>
    <section className="grid gap-4 lg:grid-cols-2">
      <article data-reveal className="study-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold">Meta diária</h2>
            <p className="mt-1 text-sm text-muted">{todayCount(progress)} de {progress.goal} {progress.goal === 1 ? 'questão' : 'questões'} hoje</p>
          </div>
          <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
            event.preventDefault()
            const updated = setDailyGoal(goal)
            setProgress(updated)
            setGoal(updated.goal)
          }}>
            <label className="text-sm">Meta <input aria-label="Meta diária de questões" type="number" min="1" max="200" required value={goal} onChange={(event) => setGoal(event.target.value)} className="ml-1 w-16 rounded-lg border border-line bg-transparent px-2 py-2" /></label>
            <button className="btn btn-ghost !px-3 !py-2 text-sm">Salvar meta</button>
          </form>
        </div>
        <div className="mt-5 h-3 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10"><div className="bar-smooth bar-grow-x h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-violet" style={{ width: `${Math.min(100, todayCount(progress) / progress.goal * 100)}%` }} /></div>
        <p className="mt-3 text-sm text-muted">{todayFlashcardCount(progress)} {todayFlashcardCount(progress) === 1 ? 'flashcard revisado hoje' : 'flashcards revisados hoje'}</p>
      </article>
      <article data-reveal className="study-card">
        <h2 className="font-display text-xl font-bold">Atividade da semana</h2>
        {dashboard.week.every((day) => !day.count) ? <p className="mt-6 text-sm text-muted">Nenhuma questão respondida nos últimos sete dias.</p> : <ul className="mt-6 flex gap-2" aria-label="Questões respondidas nos últimos sete dias">
          {dashboard.week.map((day, index) => <li key={day.key} className="min-w-0 flex-1 text-center">
            <div className="flex h-24 flex-col justify-end" aria-hidden="true">
              {day.count
                ? <div className="flex h-full flex-col justify-end">
                  {day.count / max < 0.28 && <span className="pb-1 text-xs font-semibold text-muted tabular-nums">{day.count}</span>}
                  <div className="bar-grow-y study-chart-bar flex w-full justify-center rounded-t-md text-xs font-bold tabular-nums" style={{ height: `${day.count / max * 100}%`, '--bar-delay': `${index * 45}ms` }}>
                    {day.count / max >= 0.28 && <span className="pt-1">{day.count}</span>}
                  </div>
                </div>
                : <span className="border-b border-line pb-1 text-xs text-muted">0</span>}
            </div>
            <span className="text-xs text-muted">{day.label}<span className="sr-only">, {day.count} {day.count === 1 ? 'questão' : 'questões'}</span></span>
          </li>)}
        </ul>}
      </article>
    </section>
    {dashboard.total > 0 && <section aria-label="Indicadores de desempenho" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[
        { icon: Target, label: 'Questões respondidas', value: dashboard.total, detail: `${dashboard.correct} ${dashboard.correct === 1 ? 'acerto' : 'acertos'}` },
        { icon: TrendingUp, label: 'Taxa de acerto', value: dashboard.total ? `${dashboard.rate}%` : '—', detail: 'em todas as matérias' },
        { icon: Clock3, label: 'Tempo registrado', value: formatTime(dashboard.durationMs), detail: 'durante questões respondidas' },
        { icon: Flame, label: 'Sequência atual', value: `${getStreak(progress)} dia${getStreak(progress) === 1 ? '' : 's'}`, detail: 'com estudo registrado' }
      ].map(({ icon: Icon, label, value, detail }) => <article key={label} className="study-card study-card-metric">
        <Icon className="mb-2 h-5 w-5 text-accent" aria-hidden="true" />
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 font-display text-3xl font-bold">{value}</p>
        <p className="mt-1 text-xs text-faint">{detail}</p>
      </article>)}
    </section>}
    <section data-reveal className="study-card mt-4">
      <h2 className="font-display text-xl font-bold">Desempenho por matéria</h2>
      <Link to="/quiz/Matemática?estudo=erros" className="btn btn-ghost mt-3">Abrir caderno de erros</Link>
      {dashboard.bySubject.length ? <div className="mt-5 space-y-4">{[...dashboard.bySubject].sort((a, b) => b.total - a.total).map((item, index) => <div key={item.subject} className="grid gap-2 sm:grid-cols-[180px_1fr_100px] sm:items-center"><strong className="text-sm">{item.subject}</strong><div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10"><div className="bar-grow-x h-full rounded-full bg-neon-cyan" style={{ width: `${item.rate}%`, '--bar-delay': `${index * 50}ms` }} /></div><span className="text-sm text-gray-600 dark:text-white/70">{item.rate}% · {item.correct}/{item.total}</span></div>)}</div> : <p className="mt-4 text-sm text-gray-600 dark:text-white/60">Responda questões na Prática ou nos Simulados para ver sua evolução aqui.</p>}
    </section>
    <section data-reveal className="study-card mt-4">
      <h2 className="font-display text-xl font-bold">Seus dados</h2>
      <p className="mt-2 text-sm text-muted">Baixe uma cópia de progresso, favoritas, revisões, flashcards e histórico de simulados.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button onClick={() => {
          try { exportStudyData() }
          catch (error) { toast(error.message || 'Não foi possível exportar os dados.', 'error') }
        }} className="btn btn-ghost">Exportar dados</button>
        <button type="button" className="btn btn-ghost" disabled={reading} onClick={() => fileInputRef.current?.click()}>{reading ? 'Lendo arquivo…' : 'Importar dados'}</button>
        <input ref={fileInputRef} type="file" accept=".json,application/json" aria-label="Arquivo de backup" className="hidden" onChange={readBackup} />
      </div>
    </section>
    {prepared && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-ink-950/85 px-4 py-6">
      <section ref={backupDialogRef} role="alertdialog" aria-modal="true" aria-labelledby="backup-title" aria-describedby="backup-description" className="max-h-full w-full max-w-lg overflow-auto rounded-2xl border border-line bg-surface p-5 text-fg shadow-2xl sm:p-6">
        <h2 id="backup-title" className="font-display text-2xl font-bold">Revisar importação</h2>
        <p id="backup-description" className="mt-2 text-sm text-muted">Exportado em {new Date(prepared.exportedAt).toLocaleString('pt-BR')}. Confirmar substitui os dados locais pelos valores do arquivo.</p>
        <table className="mt-4 w-full text-left text-sm">
          <thead><tr><th scope="col" className="pb-2">Dado</th><th scope="col" className="px-2 pb-2">Atual</th><th scope="col" className="pb-2">Arquivo</th></tr></thead>
          <tbody>{prepared.sections.map(({ label, current, incoming }) => <tr key={label} className="border-t border-line">
            <th scope="row" className="py-2 font-normal">{label}</th>
            <td className="px-2 py-2">{current}</td>
            <td className="py-2">{incoming ?? 'Manter atual'}</td>
          </tr>)}</tbody>
        </table>
        {backupError && <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">{backupError}</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button ref={cancelBackupRef} onClick={() => setPrepared(null)} className="btn btn-ghost">Cancelar</button>
          <button onClick={applyBackup} className="btn btn-primary">Substituir dados</button>
        </div>
      </section>
    </div>}
  </main>
}
