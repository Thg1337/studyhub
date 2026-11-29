import React from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Sparkles, Menu, X, Sun, Moon, ArrowUpRight, Pencil } from 'lucide-react'
import { useTheme } from './ThemeToggle.jsx'

const links = [
  { to: '/', label: 'Início' },
  { to: '/quiz/Matemática', label: 'Prática' },
  { to: '/simulados', label: 'Simulados' },
  { to: '/explore', label: 'Explorar' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/favoritas', label: 'Favoritas' },
  { to: '/progresso', label: 'Progresso' }
]

export default function Navbar({ currentLocation, onOpenChat, onPreloadRoute, scratchpadOpen, onToggleScratchpad }) {
  const [open, setOpen] = React.useState(false)
  const [navigation, setNavigation] = React.useState(null)
  const menuButton = React.useRef(null)
  const reduceMotion = useReducedMotion()
  const pending = navigation?.fromKey === currentLocation.key ? navigation.to : null
  React.useEffect(() => {
    setNavigation((request) => request?.fromKey === currentLocation.key ? request : null)
  }, [currentLocation.key])
  const { theme, toggle } = useTheme()
  const isActive = (to) => to === '/quiz/Matemática'
    ? currentLocation.pathname.startsWith('/quiz/')
    : currentLocation.pathname === to

  function handleMenuKey(event) {
    if (!open || event.key !== 'Escape') return
    event.preventDefault()
    setOpen(false)
    menuButton.current?.focus()
  }

  function showNavigation(event, to) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const samePath = currentLocation.pathname === to || currentLocation.pathname === encodeURI(to)
    setNavigation(samePath ? null : { fromKey: currentLocation.key, to })
    setOpen(false)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50" onKeyDown={handleMenuKey}>
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 sm:py-4">
        <div className="glass-strong flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 sm:px-5 sm:py-3">
          <Link to="/" onClick={(event) => showNavigation(event, '/')} className="group flex items-center gap-2.5" aria-label="StudyHub — início">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neon-cyan text-ink-950 transition-transform duration-200 group-hover:-rotate-6">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-display text-[1.05rem] font-bold tracking-tight text-fg">StudyHub</span>
          </Link>

          <nav className="hidden lg:flex lg:items-center lg:gap-0.5" aria-label="Navegação principal">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                data-active={isActive(link.to)}
                className={`nav-link ${pending === link.to ? '!text-accent' : ''}`}
                onClick={(event) => showNavigation(event, link.to)}
                onMouseEnter={() => onPreloadRoute?.(link.to)}
                onFocus={() => onPreloadRoute?.(link.to)}
                aria-current={isActive(link.to) ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition-colors duration-150 hover:border-line-strong hover:text-fg"
              aria-label={theme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            >
              <span className="icon-swap" data-state={theme}>
                <Sun className="icon-sun" />
                <Moon className="icon-moon" />
              </span>
            </button>

            <button type="button" onClick={onToggleScratchpad} aria-expanded={scratchpadOpen}
              aria-controls={scratchpadOpen ? 'scratchpad' : undefined} aria-label="Rascunho"
              className="btn btn-ghost !hidden !px-3 !py-2.5 lg:!inline-flex">
              <Pencil className="h-4 w-4" aria-hidden="true" /> <span className="hidden xl:inline">Rascunho</span>
            </button>

            <button type="button" onClick={(event) => onOpenChat('', event.currentTarget)} className="btn btn-ghost !hidden !px-4 !py-2.5 lg:!inline-flex">
              <Sparkles className="h-4 w-4" /> Tutor IA
            </button>

            <button
              type="button"
              ref={menuButton}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border border-line text-fg lg:hidden ${pending ? 'border-accent/50' : ''}`}
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls={open ? 'menu-mobile' : undefined}
              aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              {pending && <span aria-hidden="true" className="absolute right-0 top-0 h-2 w-2 rounded-full bg-accent" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              id="menu-mobile"
              initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.15, ease: 'easeIn' } }}
              transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="nav-sheet glass-strong mt-2 rounded-2xl p-3 lg:hidden"
            >
              <nav className="flex flex-col" aria-label="Navegação móvel">
                {links.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={(event) => showNavigation(event, link.to)}
                    onMouseEnter={() => onPreloadRoute?.(link.to)}
                    onFocus={() => onPreloadRoute?.(link.to)}
                    aria-current={isActive(link.to) ? 'page' : undefined}
                    className={`flex items-center justify-between rounded-xl px-4 py-3 text-sm transition-colors duration-150 hover:bg-surface hover:text-fg ${pending === link.to ? 'bg-surface text-accent' : 'text-muted'}`}
                  >
                    {link.label}
                    <ArrowUpRight className="h-3.5 w-3.5 text-faint" />
                  </Link>
                ))}
              </nav>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setOpen(false); onToggleScratchpad() }} aria-expanded={scratchpadOpen}
                  aria-controls={scratchpadOpen ? 'scratchpad' : undefined} className="btn btn-ghost !px-2">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Rascunho
                </button>
                <button type="button" onClick={() => { setOpen(false); onOpenChat('', menuButton.current) }} className="btn btn-ghost !px-2">
                  <Sparkles className="h-4 w-4" /> Abrir tutor IA
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  )
}
