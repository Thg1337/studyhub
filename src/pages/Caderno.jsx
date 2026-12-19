import React from 'react'
import {
  NotebookPen,
  PenLine,
  Plus,
  Search,
  FileText,
  Trash2,
  Check,
  X,
  Undo2,
  HardDrive,
  SearchX,
} from '../components/Glyphs.jsx'
import DockGlass from '../components/DockGlass.jsx'
import { useToast } from '../components/Toast.jsx'

const KEY = 'studyhub_notes_v1'
const MAX = 200
const blank = { id: null, title: '', body: '' }
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(parsed)
      ? parsed.filter((n) => n && typeof n.id === 'string')
      : []
  } catch {
    return []
  }
}

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
}

function noteDate(note) {
  const date = new Date(note.updatedAt || note.createdAt)
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : ''
}

export default function Caderno() {
  const [notes, setNotes] = React.useState(load)
  const [draft, setDraft] = React.useState(blank)
  const [query, setQuery] = React.useState('')
  const [removed, setRemoved] = React.useState(null)
  const [error, setError] = React.useState('')
  const titleRef = React.useRef(null)
  const searchRef = React.useRef(null)
  const toast = useToast()
  const term = normalize(query.trim())
  const filtered = notes.filter(
    (n) =>
      !term ||
      normalize(n.title).includes(term) ||
      normalize(n.body).includes(term),
  )
  const editing = draft.id !== null
  const canSave = Boolean(draft.title.trim() || draft.body.trim())

  function persist(next) {
    if (next.length > MAX && next.length > notes.length) {
      setError(
        'Você atingiu o limite de 200 notas. Exclua uma para guardar outra.',
      )
      return false
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      setError(
        'Não foi possível salvar neste navegador. Confira o espaço disponível e tente novamente.',
      )
      return false
    }
    setError('')
    setNotes(next)
    return true
  }

  function openEditor(note = blank) {
    setDraft({ id: note.id, title: note.title || '', body: note.body || '' })
    setError('')
    titleRef.current?.focus({ preventScroll: true })
    titleRef.current?.closest('form')?.scrollIntoView({ block: 'nearest' })
  }

  function submit(event) {
    event.preventDefault()
    if (!canSave) return
    const changes = {
      title: draft.title.trim(),
      body: draft.body.trim(),
      updatedAt: Date.now(),
    }
    const next = editing
      ? notes.map((n) => (n.id === draft.id ? { ...n, ...changes } : n))
      : [
          {
            id:
              'n_' +
              Date.now().toString(36) +
              '_' +
              Math.random().toString(36).slice(2, 7),
            createdAt: changes.updatedAt,
            ...changes,
          },
          ...notes,
        ]
    if (!persist(next)) return
    setDraft(blank)
    setQuery('')
    setRemoved(null)
    toast(editing ? 'Alterações salvas.' : 'Anotação guardada.', 'success')
  }

  function remove(note) {
    if (!persist(notes.filter((n) => n.id !== note.id))) return
    setRemoved({ note, index: notes.indexOf(note) })
    if (draft.id === note.id) setDraft(blank)
  }

  function undo() {
    const next = [...notes]
    next.splice(removed.index, 0, removed.note)
    if (persist(next)) setRemoved(null)
  }

  return (
    <main className="app-page question-studio studio-home notebook-studio">
      <header className="practice-heading">
        <div className="practice-identity">
          <span className="practice-mark" aria-hidden="true">
            <NotebookPen illustrated size={32} />
          </span>
          <div>
            <p className="page-kicker">Biblioteca pessoal</p>
            <h1>Caderno</h1>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => openEditor()}
        >
          <Plus size={18} aria-hidden="true" />
          Nova anotação
        </button>
      </header>
      <div className="practice-config notebook-layout">
        <section aria-label="Editor de anotação">
          <form
            className="notebook-paper"
            onSubmit={submit}
            onKeyDown={(event) => {
              if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === 's'
              ) {
                event.preventDefault()
                if (!event.repeat) event.currentTarget.requestSubmit()
              }
            }}
          >
            <div className="paper-bar">
              <h2>
                <PenLine size={19} aria-hidden="true" />
                {editing ? 'Editar anotação' : 'Nova anotação'}
              </h2>
              {(editing || draft.title || draft.body) && (
                <button type="button" onClick={() => openEditor()}>
                  {editing ? 'Cancelar' : 'Limpar'}
                </button>
              )}
            </div>
            <div className="paper-title">
              <label className="sr-only" htmlFor="note-title">Título</label>
              <input
                id="note-title"
                ref={titleRef}
                value={draft.title}
                maxLength={120}
                autoComplete="off"
                placeholder="Título da anotação"
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </div>
            <div className="paper-body">
              <label className="sr-only" htmlFor="note-body">Anotação</label>
              <textarea
                id="note-body"
                rows={10}
                value={draft.body}
                maxLength={8000}
                placeholder="Escreva suas ideias, fórmulas ou dúvidas…"
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
            </div>
            <div className="paper-actions">
              <span>{draft.body.length.toLocaleString('pt-BR')} / 8.000</span>
              <button className="btn btn-primary" disabled={!canSave}>
                <Check size={17} aria-hidden="true" />
                {editing ? 'Salvar alterações' : 'Guardar anotação'}
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-[var(--danger)]">
                {error}
              </p>
            )}
          </form>
          <p className="notebook-storage">
            <HardDrive size={15} aria-hidden="true" />
            As notas ficam salvas neste navegador.
          </p>
        </section>
        <section className="notebook-library" aria-label="Suas anotações">
          <div className="liquid-panel notebook-search">
            <DockGlass />
            <div className="library-count">
              <h2>Suas anotações</h2>
              <span>
                {notes.length} {notes.length === 1 ? 'nota' : 'notas'}
              </span>
            </div>
            <div className="notebook-field">
              <Search size={18} aria-hidden="true" />
              <input
                ref={searchRef}
                aria-label="Buscar anotações"
                placeholder="Buscar por título ou texto"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  aria-label="Limpar busca"
                  onClick={() => {
                    setQuery('')
                    searchRef.current?.focus()
                  }}
                >
                  <X size={17} />
                </button>
              )}
            </div>
          </div>
          {removed && (
            <div role="status" className="notebook-undo">
              Anotação excluída.
              <button type="button" onClick={undo}>
                <Undo2 size={15} />
                Desfazer
              </button>
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="notebook-empty">
              <span aria-hidden="true">
                {notes.length ? <SearchX size={27} /> : <FileText size={27} />}
              </span>
              <h3>
                {notes.length ? 'Nenhum resultado.' : 'Nenhuma anotação ainda.'}
              </h3>
              <p>
                {notes.length
                  ? 'Tente outra palavra ou limpe a busca.'
                  : 'Guarde sua primeira anotação para encontrá-la aqui.'}
              </p>
            </div>
          ) : (
            <ul className="notebook-cards">
              {filtered.map((note) => (
                <li key={note.id} data-editing={note.id === draft.id}>
                  <button
                    type="button"
                    className="note-preview"
                    onClick={() => openEditor(note)}
                  >
                    <strong>{note.title || 'Sem título'}</strong>
                    {note.body && <span>{note.body}</span>}
                    <small>{noteDate(note)}</small>
                  </button>
                  <div className="note-tools">
                    <button
                      type="button"
                      aria-label="Editar"
                      onClick={() => openEditor(note)}
                    >
                      <PenLine size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={
                        'Excluir anotação ' + (note.title || 'Sem título')
                      }
                      onClick={() => remove(note)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
