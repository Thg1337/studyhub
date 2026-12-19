import React, {
  useDeferredValue,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  lazy,
  Suspense,
} from 'react'
import { MotionConfig } from 'framer-motion'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import LoadBoundary from './components/LoadBoundary.jsx'
import Hero from './components/Hero.jsx'
import Skeleton from './components/Skeleton.jsx'
import SubjectCards from './components/SubjectCards.jsx'
import Footer from './components/Footer.jsx'
import { ToastProvider, StudyShell } from './components/Toast.jsx'
import { ThemeProvider } from './components/ThemeToggle.jsx'
import { getPageMetadata, notFoundPage } from './lib/pageMetadata.js'
import { updateMetadata } from './lib/updateMetadata.js'
import { useScrollReveal } from './lib/useScrollReveal.js'
import { useAccountSession } from './lib/accountSession.js'

const ChatAI = lazy(() => import('./components/ChatAI.jsx'))
const Scratchpad = lazy(() => import('./components/Scratchpad.jsx'))
const loadQuiz = () => import('./pages/Quiz.jsx')
const loadExplore = () => import('./pages/Explore.jsx')
const loadSimulados = () => import('./pages/Simulados.jsx')
const loadFlashcards = () => import('./pages/Flashcards.jsx')
const loadFavoritas = () => import('./pages/Favoritas.jsx')
const loadProgresso = () => import('./pages/Progresso.jsx')
const loadConta = () => import('./pages/Conta.jsx')
const loadLegal = () => import('./pages/Legal.jsx')
const loadCaderno = () => import('./pages/Caderno.jsx')
const Quiz = lazy(loadQuiz)
const Explore = lazy(loadExplore)
const Simulados = lazy(loadSimulados)
const Flashcards = lazy(loadFlashcards)
const Favoritas = lazy(loadFavoritas)
const Progresso = lazy(loadProgresso)
const Conta = lazy(loadConta)
const Legal = lazy(loadLegal)
const Caderno = lazy(loadCaderno)

const routeLoaders = {
  '/quiz': loadQuiz,
  '/explore': loadExplore,
  '/simulados': loadSimulados,
  '/flashcards': loadFlashcards,
  '/favoritas': loadFavoritas,
  '/progresso': loadProgresso,
  '/conta': loadConta,
  '/caderno': loadCaderno,
  '/privacidade': loadLegal,
  '/termos': loadLegal,
}

function preloadRoute(path) {
  const loader = routeLoaders[`/${path.split('/')[1]}`]
  if (typeof loader === 'function') loader().catch(() => {})
}

function PageNotice({ failed = false }) {
  return (
    <main className="app-page mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">
        {failed ? 'A página não carregou' : 'Página não encontrada'}
      </h1>
      <p className="mt-4 text-muted">
        {failed
          ? 'Verifique a conexão e recarregue para tentar novamente.'
          : 'Confira o endereço ou volte para o início para escolher o que estudar.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {failed && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn btn-primary"
          >
            Recarregar página
          </button>
        )}
        <Link to="/" className={failed ? 'btn btn-ghost' : 'btn btn-primary'}>
          Voltar ao início
        </Link>
      </div>
    </main>
  )
}

function ToolNotice({ name, onClose }) {
  return (
    <aside className="fixed inset-x-4 bottom-4 z-[60] max-w-sm rounded-2xl border border-line bg-[var(--bg-raised)] p-4 sm:left-auto sm:right-6">
      <p role="alert">
        Não foi possível abrir {name}. Recarregue a página para tentar
        novamente.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => window.location.reload()}
        >
          Recarregar
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Fechar aviso
        </button>
      </div>
    </aside>
  )
}

export default function App() {
  // null até a primeira abertura; depois mantemos o tutor montado para preservar a conversa.
  const [chatOpen, setChatOpen] = useState(null)
  const [scratchpadOpen, setScratchpadOpen] = useState(null)
  const [chatContext, setChatContext] = useState('')
  const chatTrigger = useRef(null)
  // Mantém a página atual visível enquanto o código da próxima rota carrega.
  const requestedLocation = useLocation()
  const account = useAccountSession(
    requestedLocation.pathname.replace(/\/+$/, '').toLowerCase() === '/conta',
  )
  const deferredLocation = useDeferredValue(requestedLocation)
  const location =
    requestedLocation.pathname === deferredLocation.pathname
      ? requestedLocation
      : deferredLocation
  const contentRef = useRef(null)
  const previousPath = useRef(location.pathname)
  const [pageAnnouncement, setPageAnnouncement] = useState('')
  const pendingPath =
    requestedLocation.pathname !== location.pathname
      ? requestedLocation.pathname
      : null
  const validPath = getPageMetadata(location.pathname) !== notFoundPage
  useScrollReveal(location.pathname)

  function openChat(context, trigger = document.activeElement) {
    chatTrigger.current = trigger
    setChatContext(context || '')
    setChatOpen(true)
  }

  useEffect(() => {
    updateMetadata(location.pathname)
  }, [location.pathname])

  useLayoutEffect(() => {
    if (previousPath.current !== location.pathname && !location.hash) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (previousPath.current === location.pathname) return
    if (chatOpen) {
      setChatOpen(false)
      return
    }
    previousPath.current = location.pathname

    const content = contentRef.current
    if (!content) return
    const focusTitle = () => {
      const title = content?.querySelector('h1')
      if (!title) return false
      title.tabIndex = -1
      title.focus({ preventScroll: true })
      const name = title.textContent.trim()
      setPageAnnouncement(`Página: ${name}`)
      return true
    }

    if (focusTitle()) return
    const observer = new MutationObserver(() => {
      if (focusTitle()) observer.disconnect()
    })
    observer.observe(content, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [location.pathname, chatOpen])

  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <StudyShell>
            <a href="#conteudo-principal" className="skip-link">
              Pular para o conteúdo principal
            </a>
            <Navbar
              currentPath={location.pathname}
              pendingPath={pendingPath}
              onOpenChat={openChat}
              scratchpadOpen={Boolean(scratchpadOpen)}
              onToggleScratchpad={() => setScratchpadOpen((value) => !value)}
              onPreloadRoute={preloadRoute}
            />
            <span className="sr-only" role="status" aria-live="polite">
              {pendingPath ? 'Carregando próxima página…' : pageAnnouncement}
            </span>
            <Suspense
              fallback={
                <main
                  id="conteudo-principal"
                  tabIndex="-1"
                  className="mx-auto max-w-7xl px-6 pt-28"
                >
                  <p role="status" className="mb-6 text-muted">
                    Carregando página…
                  </p>
                  <div aria-hidden="true" className="space-y-4">
                    <Skeleton className="h-9 w-2/3" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-32 w-full" />
                  </div>
                </main>
              }
            >
              <div
                ref={contentRef}
                key={location.pathname}
                id="conteudo-principal"
                tabIndex="-1"
                className="workspace-content"
              >
                <LoadBoundary fallback={<PageNotice failed />}>
                  <Routes location={location}>
                    <Route
                      path="/"
                      element={
                        <main
                          aria-label="Página inicial"
                          className="app-page question-studio studio-home home-studio"
                        >
                          <Hero />
                          <SubjectCards />
                        </main>
                      }
                    />
                    <Route
                      path="/quiz/:subject"
                      element={
                        validPath ? (
                          <Quiz onOpenChat={openChat} />
                        ) : (
                          <PageNotice />
                        )
                      }
                    />
                    <Route path="/explore" element={<Explore />} />
                    <Route
                      path="/simulados"
                      element={<Simulados onOpenChat={openChat} />}
                    />
                    <Route path="/flashcards" element={<Flashcards />} />
                    <Route
                      path="/favoritas"
                      element={<Favoritas onOpenChat={openChat} />}
                    />
                    <Route path="/progresso" element={<Progresso />} />
                    <Route
                      path="/conta"
                      element={<Conta key="account" account={account} />}
                    />
                    <Route path="/privacidade" element={<Legal />} />
                    <Route path="/caderno" element={<Caderno />} />
                    <Route path="/termos" element={<Legal terms />} />
                    <Route path="*" element={<PageNotice />} />
                  </Routes>
                </LoadBoundary>
              </div>
            </Suspense>
            <Footer />
            {scratchpadOpen !== null && (
              <LoadBoundary
                fallback={
                  scratchpadOpen && (
                    <ToolNotice
                      name="o rascunho"
                      onClose={() => setScratchpadOpen(false)}
                    />
                  )
                }
              >
                <Suspense fallback={null}>
                  <Scratchpad
                    open={scratchpadOpen}
                    onClose={() => setScratchpadOpen(false)}
                  />
                </Suspense>
              </LoadBoundary>
            )}
            {chatOpen !== null && (
              <LoadBoundary
                fallback={
                  chatOpen && (
                    <ToolNotice
                      name="o tutor"
                      onClose={() => {
                        setChatOpen(false)
                        chatTrigger.current?.focus()
                      }}
                    />
                  )
                }
              >
                <Suspense
                  fallback={
                    <div
                      role="status"
                      className="fixed bottom-6 right-6 z-[60] border border-line bg-[var(--bg-raised)] rounded-xl px-4 py-3"
                    >
                      Abrindo tutor…
                    </div>
                  }
                >
                  <ChatAI
                    open={chatOpen}
                    onClose={() => setChatOpen(false)}
                    context={chatContext}
                    returnFocusTo={chatTrigger.current}
                  />
                </Suspense>
              </LoadBoundary>
            )}
          </StudyShell>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
