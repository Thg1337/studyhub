import React from 'react'
import { Link } from 'react-router-dom'
import {
  Menu,
  X,
  Sun,
  Moon,
  Pencil,
  ArrowUpRight,
  UserRound,
  Sparkles,
} from 'lucide-react'
import DockGlass from './DockGlass.jsx'
import StudyIcon from './StudyIcon.jsx'
import { useTheme } from './ThemeToggle.jsx'

const groups = [
  {
    label: 'Estudar',
    links: [
      { to: '/', label: 'Início', icon: 'dashboard' },
      { to: '/quiz/Matemática', label: 'Questões', icon: 'questions' },
      { to: '/simulados', label: 'Simulados', icon: 'exam' },
      { to: '/explore', label: 'Matérias', icon: 'explore' },
    ],
  },
  {
    label: 'Biblioteca',
    links: [
      { to: '/caderno', label: 'Caderno', icon: 'notebook' },
      { to: '/flashcards', label: 'Flashcards', icon: 'cards' },
      { to: '/favoritas', label: 'Salvas', icon: 'saved' },
      { to: '/progresso', label: 'Meu progresso', icon: 'progress' },
    ],
  },
]

function navSection(path) {
  const normalized = path?.replace(/\/+$/, '').toLowerCase() || '/'
  return normalized.startsWith('/quiz/') ? '/quiz/Matemática' : normalized
}

export default function Navbar({
  currentPath,
  pendingPath,
  onOpenChat,
  onPreloadRoute,
  scratchpadOpen,
  onToggleScratchpad,
}) {
  const [open, setOpen] = React.useState(false)
  const menuButton = React.useRef(null)
  const { theme, toggle } = useTheme()
  const active = navSection(currentPath)
  const closeMenu = () => setOpen(false)

  React.useEffect(() => {
    setOpen(false)
  }, [currentPath])
  React.useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia('(min-width: 921px)')
    desktop.addEventListener('change', closeMenu)
    function escape(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }
    document.addEventListener('keydown', escape)
    return () => {
      desktop.removeEventListener('change', closeMenu)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  const activeIndex = groups
    .flatMap((group) => group.links)
    .findIndex((link) => link.to === active)
  const navigation = (mobile) => (
    <nav
      aria-label={mobile ? 'Navegação móvel' : 'Navegação principal'}
      className={
        mobile ? 'workspace-navigation' : 'workspace-navigation study-dock'
      }
      style={mobile ? undefined : { '--active-index': activeIndex }}
      data-selected={!mobile && activeIndex >= 0 ? 'true' : undefined}
    >
      {!mobile && <DockGlass />}
      {groups.map((group) => (
        <div className="nav-group" key={group.label}>
          <p className="nav-group-label">{group.label}</p>
          {group.links.map(({ to, label, icon }) => (
            <Link
              key={to}
              to={to}
              onClick={(event) => {
                if (
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.shiftKey &&
                  !event.altKey
                )
                  closeMenu()
              }}
              onMouseEnter={() => onPreloadRoute?.(to)}
              onFocus={() => onPreloadRoute?.(to)}
              className="workspace-nav-link"
              aria-current={active === to ? 'page' : undefined}
              data-pending={
                pendingPath && navSection(pendingPath) === to
                  ? 'true'
                  : undefined
              }
            >
              <StudyIcon
                name={icon}
                size={18}
                strokeWidth={1.7}
                aria-hidden="true"
              />
              <span>{label}</span>
              {active === to && (
                <span
                  className="nav-current-dot nav-active-indicator"
                  aria-hidden="true"
                />
              )}
            </Link>
          ))}
        </div>
      ))}
      <Link
        to="/conta"
        className="workspace-nav-link nav-account"
        onClick={closeMenu}
        aria-current={active === '/conta' ? 'page' : undefined}
      >
        <UserRound size={18} aria-hidden="true" /> Minha conta{' '}
        <ArrowUpRight size={15} className="ml-auto" aria-hidden="true" />
      </Link>
      {!mobile && (
        <button
          type="button"
          ref={menuButton}
          className="mobile-menu-trigger"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={open ? 'menu-mobile' : undefined}
          aria-label={open ? 'Fechar menu' : 'Abrir menu'}
        >
          {open ? <X size={21} /> : <Menu size={21} />}
          <span>{open ? 'Fechar' : 'Mais'}</span>
        </button>
      )}
      {!mobile && (
        <button
          type="button"
          onClick={() => {
            closeMenu()
            onToggleScratchpad()
          }}
          aria-label="Rascunho"
          aria-expanded={scratchpadOpen}
          aria-controls={scratchpadOpen ? 'scratchpad' : undefined}
          className="workspace-nav-link scratchpad-trigger"
        >
          <Pencil size={21} aria-hidden="true" />
          <span>Rascunho</span>
        </button>
      )}
    </nav>
  )

  return (
    <>
      <header className="workspace-topbar no-print">
        <div className="masthead">
          <Link
            to="/"
            aria-hidden={open || undefined}
            inert={open ? '' : undefined}
            className="wordmark"
            aria-label="StudyHub — início"
          >
            <img src="/studyhub-mark.svg" alt="" width="34" height="34" />
            StudyHub
          </Link>
          {navigation(false)}
          <div
            className="topbar-actions"
            aria-hidden={open || undefined}
            inert={open ? '' : undefined}
          >
            <button
              className="ask-tutor"
              type="button"
              aria-label="Tirar dúvida"
              onClick={(event) => onOpenChat('', event.currentTarget)}
            >
              <Sparkles size={17} aria-hidden="true" /> Tutor
            </button>

            <button
              type="button"
              onClick={toggle}
              className="topbar-icon"
              aria-label={
                theme === 'dark'
                  ? 'Mudar para tema claro'
                  : 'Mudar para tema escuro'
              }
            >
              {theme === 'dark' ? (
                <Sun size={18} aria-hidden="true" />
              ) : (
                <Moon size={18} aria-hidden="true" />
              )}
            </button>
            <Link
              to="/conta"
              className="topbar-avatar"
              aria-label="Minha conta"
            >
              <UserRound size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        {pendingPath && <span className="nav-loading" aria-hidden="true" />}
        {open && (
          <div id="menu-mobile" className="mobile-workspace-menu">
            {navigation(true)}
            <div className="mobile-menu-tools">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  closeMenu()
                  onOpenChat('', menuButton.current)
                }}
              >
                <StudyIcon name="tutor" size={16} aria-hidden="true" />
                Tirar dúvida
              </button>
            </div>
          </div>
        )}
      </header>
      {open && (
        <button
          type="button"
          aria-label="Fechar navegação"
          className="mobile-menu-backdrop no-print"
          onClick={() => {
            closeMenu()
            menuButton.current?.focus()
          }}
          tabIndex={-1}
        />
      )}
    </>
  )
}
