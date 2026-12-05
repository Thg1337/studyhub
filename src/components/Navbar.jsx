import React from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, useIsPresent, useReducedMotion } from 'framer-motion'
import { MessageCircle, Menu, X, Sun, Moon, Pencil, ChevronDown, UserRound } from 'lucide-react'
import { useTheme } from './ThemeToggle.jsx'

const practicePath = '/quiz/Matemática'

const links = [
  { to: '/', label: 'Início' },
  { to: practicePath, label: 'Questões' },
  { to: '/simulados', label: 'Simulados' },
  { to: '/explore', label: 'Matérias' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/favoritas', label: 'Salvas' },
  { to: '/progresso', label: 'Meu progresso' }
]
const mainLinks = links.filter((link) => ['Início', 'Questões', 'Simulados', 'Matérias'].includes(link.label))
const studyLinks = links.filter((link) => ['Flashcards', 'Salvas', 'Meu progresso'].includes(link.label))

function navSection(path) {
  const normalized = path?.replace(/\/+$/, '').toLowerCase() || '/'
  return normalized.startsWith('/quiz/') ? practicePath : normalized
}

function MobileSheet(props) {
  const isPresent = useIsPresent()
  return <motion.div {...props} inert={isPresent ? undefined : ''} aria-hidden={isPresent ? undefined : true} />
}

export default function Navbar({ currentPath, pendingPath, onOpenChat, onPreloadRoute, scratchpadOpen, onToggleScratchpad, signedIn }) {
  const [open, setOpen] = React.useState(false)
  const menuButton = React.useRef(null)
  const studyMenu = React.useRef(null)
  const studyTrigger = React.useRef(null)
  const reduceMotion = useReducedMotion()
  const { theme, toggle } = useTheme()
  const activeSection = navSection(currentPath)
  const pendingSection = pendingPath && navSection(pendingPath)
  const isActive = (to) => to === activeSection
  const profilePath = signedIn ? '/conta' : '/login'
  const profileLabel = signedIn ? 'Minha conta' : 'Entrar'

  React.useEffect(() => {
    function closeOnOutsideClick(event) {
      const menu = studyMenu.current
      if (menu?.open && !menu.contains(event.target)) menu.open = false
    }
    function closeOnEscape(event) {
      if (event.key !== 'Escape' || !studyMenu.current?.open) return
      event.preventDefault()
      studyMenu.current.open = false
      studyTrigger.current?.focus()
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [])

  function handleMenuKey(event) {
    if (!open || event.key !== 'Escape') return
    event.preventDefault()
    setOpen(false)
    menuButton.current?.focus()
  }

  function closeMenuOnNavigation(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    setOpen(false)
    if (studyMenu.current) studyMenu.current.open = false
  }

  return (
    <motion.header layoutRoot className="fixed inset-x-0 top-0 z-50" onKeyDown={handleMenuKey}>
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 sm:py-4">
        <div className="glass-strong relative flex items-center justify-between gap-3 rounded-2xl px-3 py-2.5 sm:px-5 sm:py-3">
          <Link to="/" onClick={closeMenuOnNavigation} className="group flex items-center gap-2.5" aria-label="StudyHub — início">
            <img src="/studyhub-mark.svg" alt="" width="32" height="32" className="h-8 w-8 rounded-lg" />
            <span className="font-display text-[1.05rem] font-bold tracking-tight text-fg">StudyHub</span>
          </Link>

          <nav className="hidden lg:flex lg:items-center lg:gap-0.5" aria-label="Navegação principal">
            {mainLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                data-active={isActive(link.to)}
                data-pending={pendingSection === link.to ? 'true' : undefined}
                className="nav-link"
                onClick={closeMenuOnNavigation}
                onMouseEnter={() => onPreloadRoute?.(link.to)}
                onFocus={() => onPreloadRoute?.(link.to)}
                aria-current={isActive(link.to) ? 'page' : undefined}
              >
                {link.label}
                {isActive(link.to) && <motion.span
                  aria-hidden="true"
                  className="nav-active-indicator"
                  layoutId={reduceMotion ? undefined : 'primary-nav-indicator'}
                  transition={{ layout: { duration: 0.21, ease: [0.2, 0.85, 0.25, 1] } }}
                />}
              </Link>
            ))}
            <details ref={studyMenu} className="study-menu group relative" onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
            }}>
              <summary ref={studyTrigger} className="nav-link cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden">
                Meu estudo <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="study-dropdown absolute right-0 top-full z-10 mt-2 min-w-52 rounded-2xl p-1.5">
                {studyLinks.map((link) => <Link key={link.to} to={link.to} onClick={closeMenuOnNavigation}
                  onMouseEnter={() => onPreloadRoute?.(link.to)} onFocus={() => onPreloadRoute?.(link.to)}
                  aria-current={isActive(link.to) ? 'page' : undefined}
                  className="nav-sheet-link flex min-h-11 items-center rounded-xl px-3.5 py-2.5 text-sm">{link.label}</Link>)}
              </div>
            </details>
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
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Tirar dúvida
            </button>

            <Link
              to={profilePath}
              aria-label={profileLabel}
              title={profileLabel}
              aria-current={isActive(profilePath) ? 'page' : undefined}
              onClick={closeMenuOnNavigation}
              onMouseEnter={() => onPreloadRoute?.(profilePath)}
              onFocus={() => onPreloadRoute?.(profilePath)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-colors duration-150 hover:border-line-strong hover:text-fg aria-[current=page]:border-[var(--accent-line)] aria-[current=page]:text-accent"
            >
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </Link>

            <button
              type="button"
              ref={menuButton}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border border-line text-fg lg:hidden ${pendingPath ? 'border-accent/50' : ''}`}
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls={open ? 'menu-mobile' : undefined}
              aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              {pendingPath && <span aria-hidden="true" className="absolute right-0 top-0 h-2 w-2 rounded-full bg-accent" />}
            </button>
          </div>
          {pendingPath && <span className="nav-loading" aria-hidden="true" />}
        </div>

        <AnimatePresence>
          {open && (
            <MobileSheet
              id="menu-mobile"
              initial={reduceMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.15, ease: 'easeIn' } }}
              transition={{ duration: reduceMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="nav-sheet glass-strong mt-2 rounded-2xl p-3 lg:hidden"
            >
              <nav className="flex flex-col" aria-label="Navegação móvel">
                <p className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-faint">Começar a estudar</p>
                {mainLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={closeMenuOnNavigation}
                    onMouseEnter={() => onPreloadRoute?.(link.to)}
                    onFocus={() => onPreloadRoute?.(link.to)}
                    aria-current={isActive(link.to) ? 'page' : undefined}
                    data-pending={pendingSection === link.to ? 'true' : undefined}
                    className="nav-sheet-link flex items-center justify-between rounded-xl px-4 py-3 text-sm transition-colors duration-150"
                  >
                    {link.label}
                  </Link>
                ))}
                <p className="px-4 pb-1 pt-5 text-xs font-semibold uppercase tracking-wider text-faint">Meu estudo</p>
                {studyLinks.map((link) => (
                  <Link key={link.to} to={link.to} onClick={closeMenuOnNavigation}
                    onMouseEnter={() => onPreloadRoute?.(link.to)} onFocus={() => onPreloadRoute?.(link.to)}
                    aria-current={isActive(link.to) ? 'page' : undefined}
                    className="nav-sheet-link rounded-xl px-4 py-3 text-sm">{link.label}</Link>
                ))}
              </nav>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setOpen(false); onToggleScratchpad() }} aria-expanded={scratchpadOpen}
                  aria-controls={scratchpadOpen ? 'scratchpad' : undefined} className="btn btn-ghost !px-2">
                  <Pencil className="h-4 w-4" aria-hidden="true" /> Rascunho
                </button>
                <button type="button" onClick={() => { setOpen(false); onOpenChat('', menuButton.current) }} className="btn btn-ghost !px-2">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> Tirar dúvida
                </button>
              </div>
            </MobileSheet>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  )
}
