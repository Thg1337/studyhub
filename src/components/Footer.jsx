import React from 'react'
import { Link } from 'react-router-dom'

const studyLinks = [
  { to: '/explore', label: 'Matérias' },
  { to: '/quiz/Matemática', label: 'Questões' },
  { to: '/simulados', label: 'Simulados' }
]

const trackLinks = [
  { to: '/progresso', label: 'Meu progresso' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/favoritas', label: 'Questões salvas' }
]

export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label="StudyHub — início">
            <img src="/studyhub-mark.svg" alt="" width="32" height="32" className="h-8 w-8 rounded-lg" />
            <span className="font-display text-lg font-bold tracking-tight text-fg">StudyHub</span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
            Pratique com questões do ENEM, entenda seus erros e acompanhe sua evolução.
          </p>
        </div>

        <nav aria-label="Estudar">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-faint">Estudar</h2>
          <ul className="mt-4 space-y-2.5">
            {studyLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="inline-flex items-center gap-1 text-sm text-muted transition-colors duration-150 hover:text-fg">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Acompanhar">
          <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-faint">Acompanhar</h2>
          <ul className="mt-4 space-y-2.5">
            {trackLinks.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="inline-flex items-center gap-1 text-sm text-muted transition-colors duration-150 hover:text-fg">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-line px-6 py-6 text-xs text-faint">
        <p>© 2026 StudyHub</p>
        <p>Seu progresso fica neste navegador. Exporte uma cópia para guardar seus estudos.</p>
        <nav aria-label="Documentos do StudyHub" className="flex flex-wrap gap-x-3 gap-y-2">
          <Link to="/privacidade" className="underline">Privacidade</Link>
          <Link to="/termos" className="underline">Termos de uso</Link>
        </nav>
      </div>
    </footer>
  )
}
