import React, { useDeferredValue, useEffect, useRef, useState, lazy, Suspense } from 'react'
import { MotionConfig } from 'framer-motion'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Navbar from './components/Navbar.jsx'
import LoadBoundary from './components/LoadBoundary.jsx'
import Hero from './components/Hero.jsx'
import Skeleton from './components/Skeleton.jsx'
import SubjectCards from './components/SubjectCards.jsx'
import Footer from './components/Footer.jsx'
import { ToastProvider } from './components/Toast.jsx'
import { ThemeProvider } from './components/ThemeToggle.jsx'
import { getPageMetadata, notFoundPage } from './lib/pageMetadata.js'
import { updateMetadata } from './lib/updateMetadata.js'
import { useScrollReveal } from './lib/useScrollReveal.js'

const ChatAI = lazy(() => import('./components/ChatAI.jsx'))
const Scratchpad = lazy(() => import('./components/Scratchpad.jsx'))
const loadQuiz = () => import('./pages/Quiz.jsx')
const loadExplore = () => import('./pages/Explore.jsx')
const loadSimulados = () => import('./pages/Simulados.jsx')
const loadFlashcards = () => import('./pages/Flashcards.jsx')
const loadFavoritas = () => import('./pages/Favoritas.jsx')
const loadProgresso = () => import('./pages/Progresso.jsx')
const Quiz = lazy(loadQuiz)
const Explore = lazy(loadExplore)
const Simulados = lazy(loadSimulados)
const Flashcards = lazy(loadFlashcards)
const Favoritas = lazy(loadFavoritas)
const Progresso = lazy(loadProgresso)

const routeLoaders = {
  '/quiz': loadQuiz,
  '/explore': loadExplore,
  '/simulados': loadSimulados,
  '/flashcards': loadFlashcards,
  '/favoritas': loadFavoritas,
  '/progresso': loadProgresso
}

function preloadRoute(path) {
  const loader = routeLoaders[`/${path.split('/')[1]}`]
  if (typeof loader === 'function') loader().catch(() => {})
}

const method = [
  {
    title: 'Diagnóstico por área',
    text: 'Veja seu desempenho por área e a faixa de incerteza do resultado.'
  },
  {
    title: 'Cada erro vira revisão',
    text: 'A questão errada entra na fila de revisão espaçada e volta no intervalo certo para fixar.'
  },
  {
    title: 'Tutor com contexto',
    text: 'Peça uma dica ou uma explicação com o texto da questão e, depois da resposta, o gabarito.'
  }
]

function MethodSection() {
  return (
    <section id="metodo" className="mx-auto max-w-7xl scroll-mt-24 px-6 py-20 sm:py-24">
      <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div data-reveal>
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Método
            </p>
            <h2 className="display-title mt-4 max-w-md font-display text-3xl font-bold sm:text-4xl md:text-5xl">
              Um ciclo que fecha: erro, explicação, revisão.
            </h2>
            <p className="body-copy mt-5 max-w-sm text-sm leading-relaxed text-muted">
              Não é sobre responder mais. É sobre entender por que errou e voltar na hora certa.
            </p>
            <Link to="/progresso" className="btn btn-ghost mt-8">
              Ver meu progresso <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <ol>
          {method.map((item, index) => (
            <li
              key={item.title}
              data-reveal
              style={{ '--reveal-delay': `${index * 60}ms` }}
              className="border-t border-line py-7"
            >
              <div>
                <h3 className="font-display text-xl font-semibold tracking-tight">{item.title}</h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function ClosingBand() {
  return (
    <section className="mx-auto max-w-7xl px-6 pb-20 sm:pb-24">
      <div className="cta-band" data-reveal>
        <p className="eyebrow">
          <span className="eyebrow-dot" aria-hidden="true" />
          Comece agora
        </p>
        <h2 className="display-title mt-4 max-w-2xl font-display text-3xl font-bold sm:text-4xl md:text-5xl">
          Uma questão por vez. Até virar rotina.
        </h2>
        <p className="body-copy mt-4 max-w-md text-sm leading-relaxed text-muted">
          Sem cadastro e sem assinatura. Abra a prática e comece pela matéria que você mais precisa.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/quiz/Matemática?estudo=treino" className="btn btn-primary">
            Abrir a prática <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/simulados" className="btn btn-ghost">Fazer um simulado</Link>
        </div>
      </div>
    </section>
  )
}

function PageNotice({ failed = false }) {
  return (
    <main className="mx-auto max-w-3xl px-6 pb-24 pt-36">
      <h1 className="font-display text-3xl font-bold sm:text-4xl">
        {failed ? 'A página não carregou' : 'Página não encontrada'}
      </h1>
      <p className="mt-4 text-muted">
        {failed ? 'Verifique a conexão e recarregue para tentar novamente.' : 'Confira o endereço ou volte para o início para escolher o que estudar.'}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {failed && (
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">Recarregar página</button>
        )}
        <Link to="/" className={failed ? 'btn btn-ghost' : 'btn btn-primary'}>Voltar ao início</Link>
      </div>
    </main>
  )
}

function ToolNotice({ name, onClose }) {
  return (
    <aside className="fixed inset-x-4 bottom-4 z-[60] max-w-sm rounded-2xl border border-line bg-[var(--bg-raised)] p-4 sm:left-auto sm:right-6">
      <p role="alert">Não foi possível abrir {name}. Recarregue a página para tentar novamente.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Recarregar</button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>Fechar aviso</button>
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
  const deferredLocation = useDeferredValue(requestedLocation)
  const location = requestedLocation.pathname === deferredLocation.pathname ? requestedLocation : deferredLocation
  const contentRef = useRef(null)
  const previousPath = useRef(location.pathname)
  const [hasNavigated, setHasNavigated] = useState(false)
  const [pageAnnouncement, setPageAnnouncement] = useState('')
  const pendingPath = requestedLocation.pathname !== location.pathname ? requestedLocation.pathname : null
  const animateEntrance = hasNavigated || previousPath.current !== location.pathname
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

  useEffect(() => {
    if (previousPath.current === location.pathname) return
    if (chatOpen) {
      setChatOpen(false)
      return
    }
    previousPath.current = location.pathname
    setHasNavigated(true)

    const content = contentRef.current
    if (!content) return
    const focusTitle = () => {
      const title = content?.querySelector('h1')
      if (!title) return false
      title.tabIndex = -1
      title.focus()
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
          <div className="relative min-h-screen">
            <a href="#conteudo-principal" className="skip-link">Pular para o conteúdo principal</a>
            <Navbar currentPath={location.pathname} pendingPath={pendingPath} onOpenChat={openChat}
              scratchpadOpen={Boolean(scratchpadOpen)} onToggleScratchpad={() => setScratchpadOpen((value) => !value)}
              onPreloadRoute={preloadRoute} />
            <span className="sr-only" role="status" aria-live="polite">{pendingPath ? 'Carregando próxima página…' : pageAnnouncement}</span>
            <Suspense fallback={<main id="conteudo-principal" tabIndex="-1" className="mx-auto max-w-7xl px-6 pt-28"><p role="status" className="mb-6 text-muted">Carregando página…</p><div aria-hidden="true" className="space-y-4"><Skeleton className="h-9 w-2/3" /><Skeleton className="h-20 w-full" /><Skeleton className="h-32 w-full" /></div></main>}>
              <div ref={contentRef} key={location.pathname} id="conteudo-principal" tabIndex="-1"
                className={animateEntrance ? 'page-enter' : undefined}>
                <LoadBoundary fallback={<PageNotice failed />}>
                  <Routes location={location}>
                    <Route path="/" element={
                      <main aria-label="Página inicial">
                        <Hero />
                        <SubjectCards />
                        <MethodSection />
                        <ClosingBand />
                      </main>
                    } />
                    <Route path="/quiz/:subject" element={validPath ? <Quiz onOpenChat={openChat} /> : <PageNotice />} />
                    <Route path="/explore" element={<Explore />} />
                    <Route path="/simulados" element={<Simulados onOpenChat={openChat} />} />
                    <Route path="/flashcards" element={<Flashcards />} />
                    <Route path="/favoritas" element={<Favoritas onOpenChat={openChat} />} />
                    <Route path="/progresso" element={<Progresso />} />
                    <Route path="*" element={<PageNotice />} />
                  </Routes>
                </LoadBoundary>
              </div>
            </Suspense>
            <Footer />
            {scratchpadOpen !== null && (
              <LoadBoundary fallback={scratchpadOpen && <ToolNotice name="o rascunho" onClose={() => setScratchpadOpen(false)} />}>
                <Suspense fallback={null}>
                  <Scratchpad open={scratchpadOpen} onClose={() => setScratchpadOpen(false)} />
                </Suspense>
              </LoadBoundary>
            )}
            {chatOpen !== null && (
              <LoadBoundary fallback={chatOpen && <ToolNotice name="o tutor" onClose={() => {
                setChatOpen(false)
                chatTrigger.current?.focus()
              }} />}>
                <Suspense fallback={<div role="status" className="fixed bottom-6 right-6 z-[60] glass-strong rounded-xl px-4 py-3">Abrindo tutor…</div>}>
                  <ChatAI open={chatOpen} onClose={() => setChatOpen(false)} context={chatContext} returnFocusTo={chatTrigger.current} />
                </Suspense>
              </LoadBoundary>
            )}
          </div>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  )
}
