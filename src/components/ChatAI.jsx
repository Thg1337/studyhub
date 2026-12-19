import React from 'react'
import { useStudyMotion } from '../lib/motion.js'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  ArrowUp,
  Sparkles,
  Bot,
  Lightbulb,
  ListChecks,
  BookOpen,
  ArrowUpRight,
  ShieldCheck,
} from './Glyphs.jsx'
import DockGlass from './DockGlass.jsx'
import LoadBoundary from './LoadBoundary.jsx'
import { askAI } from '../lib/ai.js'
import useModalFocus from '../lib/useModalFocus.js'

const AIResponse = React.lazy(() => import('./AIResponse.jsx'))

const generalPrompts = [
  [
    Lightbulb,
    'Entender um conceito',
    'Explique com um exemplo simples como funciona ',
  ],
  [
    ListChecks,
    'Praticar uma questão',
    'Crie uma questão no estilo ENEM, sem revelar o gabarito, sobre ',
  ],
  [
    BookOpen,
    'Revisar um assunto',
    'Faça um resumo com os pontos mais importantes sobre ',
  ],
]
const questionPrompts = [
  [
    Lightbulb,
    'Pedir uma dica',
    'Dê uma dica para começar sem revelar a resposta.',
  ],
  [
    ListChecks,
    'Organizar a resolução',
    'Como posso dividir a resolução desta questão em etapas?',
  ],
  [
    BookOpen,
    'Revisar a teoria',
    'Explique os conceitos necessários para resolver esta questão.',
  ],
]

function TutorStart({ context, onPick }) {
  return (
    <div className="tutor-start">
      <div className="tutor-art" aria-hidden="true">
        <svg viewBox="0 0 144 108" fill="none">
          <g transform="rotate(-7 72 54)">
            <path d="M72 29V14" stroke="currentColor" strokeWidth="4" />
            <circle cx="72" cy="12" r="7" fill="#ff966b" />
            <rect
              x="16"
              y="45"
              width="112"
              height="30"
              rx="12"
              fill="#9984dc"
            />
            <rect x="24" y="27" width="96" height="68" rx="27" fill="#c7b9ff" />
            <rect x="32" y="35" width="80" height="49" rx="20" fill="#252334" />
            <path
              d="M54 53v7m36-7v7"
              stroke="#ffe481"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M65 67q7 8 14 0"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
          <path
            d="M124 4Q125 17 138 18Q125 19 124 32Q123 19 110 18Q123 17 124 4"
            fill="#ffbf45"
          />
          <path
            d="M13 18v14M6 25h14"
            stroke="#84d9bd"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <h3>
        {context ? 'Vamos analisar a questão?' : 'O que você quer aprender?'}
      </h3>
      <p>
        {context
          ? 'Já recebi o enunciado em texto. Pergunte sobre a parte que gerou dúvida.'
          : 'Escreva sua dúvida ou escolha um ponto de partida.'}
      </p>
      <div className="tutor-prompts">
        {(context ? questionPrompts : generalPrompts).map(
          ([Icon, label, prompt]) => (
            <button type="button" key={label} onClick={() => onPick(prompt)}>
              <span>
                <Icon illustrated size={19} aria-hidden="true" />
              </span>
              {label}
              <ArrowUpRight size={17} aria-hidden="true" />
            </button>
          ),
        )}
      </div>
    </div>
  )
}

export default function ChatAI({ open, onClose, context, returnFocusTo }) {
  const [messages, setMessages] = React.useState([])
  const [input, setInput] = React.useState('')
  const [typing, setTyping] = React.useState(false)
  const [sendError, setSendError] = React.useState(null)
  const [cooldown, setCooldown] = React.useState(null)
  const {
    reduced: reduceMotion,
    panel: panelMotion,
    fade: fadeMotion,
  } = useStudyMotion()
  const overlayRef = React.useRef(null)
  const scrollRef = React.useRef(null)
  const dialogRef = React.useRef(null)
  const closeButtonRef = React.useRef(null)
  const inputRef = React.useRef(null)
  const requestRef = React.useRef(null)
  const followScroll = React.useRef(true)
  const isRateLimited = cooldown?.retryAt > Date.now()
  const errorText = isRateLimited
    ? cooldown.message
    : sendError?.retryAt
      ? 'O período de espera terminou. Você já pode tentar novamente.'
      : sendError?.message
  useModalFocus(open, dialogRef, closeButtonRef, onClose, returnFocusTo)

  React.useEffect(() => {
    followScroll.current = true
    setTyping(false)
    setSendError(null)
    setInput('')
    setMessages([])
    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [context])

  React.useEffect(() => {
    if (!cooldown) return
    let timer
    const checkRetryTime = () => {
      const remaining = cooldown.retryAt - Date.now()
      if (remaining > 0)
        timer = setTimeout(checkRetryTime, Math.min(remaining, 2147483647))
      else setCooldown(null)
    }
    checkRetryTime()
    return () => clearTimeout(timer)
  }, [cooldown])

  React.useEffect(() => {
    if (open && messages.length && followScroll.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, typing, open, errorText])

  const requestReply = async (nextMessages) => {
    if (requestRef.current || cooldown?.retryAt > Date.now()) return
    const controller = new AbortController()
    requestRef.current = controller
    followScroll.current = true
    setMessages(nextMessages)
    setSendError(null)
    setTyping(true)

    try {
      const apiMessages = nextMessages
        .filter((message) => !message.failed)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.text }))

      const reply = await askAI(apiMessages, {
        task: 'tutor',
        context,
        max_tokens: 900,
        signal: controller.signal,
      })
      if (requestRef.current !== controller) return
      setMessages((history) => [
        ...history,
        { role: 'assistant', text: reply, renderMarkdown: true },
      ])
    } catch (err) {
      if (requestRef.current === controller) {
        setMessages((history) => [
          ...history.slice(0, -1),
          { ...history.at(-1), failed: true },
        ])
        setSendError(err)
        if (err.retryAt > Date.now()) setCooldown(err)
      }
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null
        setTyping(false)
      }
    }
  }

  React.useLayoutEffect(() => {
    const field = inputRef.current
    if (!open || !field) return
    field.style.height = 'auto'
    field.style.height = field.scrollHeight + 'px'
  }, [input, open])

  React.useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!open || !viewport) return
    const fitKeyboard = () => {
      const style = overlayRef.current?.style
      if (!style) return
      style.setProperty('--tutor-height', viewport.height + 'px')
      style.setProperty('--tutor-top', viewport.offsetTop + 'px')
    }
    fitKeyboard()
    viewport.addEventListener('resize', fitKeyboard)
    viewport.addEventListener('scroll', fitKeyboard)
    return () => {
      viewport.removeEventListener('resize', fitKeyboard)
      viewport.removeEventListener('scroll', fitKeyboard)
    }
  }, [open])

  function pickPrompt(prompt) {
    setInput((current) => {
      const previous = (context ? questionPrompts : generalPrompts).find(
        ([, , text]) => current.startsWith(text),
      )
      const draft = previous ? current.slice(previous[2].length) : current
      const prefix = prompt + (context && draft ? '\n' : '')
      return prefix.length + draft.length <= 4000 ? prefix + draft : current
    })
    inputRef.current?.focus()
  }

  function send(event) {
    event.preventDefault()
    const text = input.trim()
    if (!text || requestRef.current || cooldown?.retryAt > Date.now()) return
    setInput('')
    inputRef.current?.focus()
    requestReply([...messages, { role: 'user', text }])
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div {...fadeMotion} ref={overlayRef} className="tutor-overlay">
          <div
            onClick={onClose}
            aria-hidden="true"
            className="tutor-backdrop"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="studyhub-tutor-title"
            {...panelMotion}
            className="tutor-window"
          >
            <header className="tutor-heading">
              <span className="practice-mark" aria-hidden="true">
                <Sparkles illustrated size={24} />
              </span>
              <div>
                <h2 id="studyhub-tutor-title">Tutor IA</h2>
                <p>
                  {context
                    ? 'Tutor com contexto da questão atual'
                    : 'Assistente de estudos'}
                </p>
              </div>
              <button
                type="button"
                ref={closeButtonRef}
                onClick={onClose}
                aria-label="Fechar tutor IA"
              >
                <X size={20} />
              </button>
            </header>
            <div
              ref={scrollRef}
              role="log"
              aria-label="Conversa com o Tutor"
              className="tutor-log scrollbar-thin"
              onScroll={(event) => {
                const panel = event.currentTarget
                followScroll.current =
                  panel.scrollHeight - panel.scrollTop - panel.clientHeight < 32
              }}
            >
              {!messages.length && (
                <TutorStart context={context} onPick={pickPrompt} />
              )}
              <AnimatePresence initial={false}>
                {messages.map((m, i) => (
                  <motion.div
                    key={i}
                    {...panelMotion}
                    className={
                      m.role === 'user'
                        ? 'tutor-turn from-student'
                        : 'tutor-turn'
                    }
                  >
                    {m.role === 'assistant' && (
                      <span className="tutor-face" aria-hidden="true">
                        <Bot size={20} />
                      </span>
                    )}
                    <div className="tutor-bubble">
                      {m.renderMarkdown ? (
                        <LoadBoundary
                          fallback={
                            <p className="whitespace-pre-wrap break-words">
                              {m.text}
                            </p>
                          }
                        >
                          <React.Suspense
                            fallback={
                              <p className="whitespace-pre-wrap break-words">
                                {m.text}
                              </p>
                            }
                          >
                            <div className="tutor-response-enter">
                              <AIResponse text={m.text} />
                            </div>
                          </React.Suspense>
                        </LoadBoundary>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">
                          {m.text}
                        </p>
                      )}
                      {m.failed && (
                        <p className="mt-1 text-xs font-semibold">
                          Sem resposta
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {typing && (
                <motion.div {...panelMotion} className="tutor-turn">
                  <span className="sr-only" role="status">
                    Aguardando resposta do tutor…
                  </span>
                  <span className="tutor-face">
                    <Bot size={20} />
                  </span>
                  <div className="tutor-bubble flex items-center gap-1.5">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="h-2 w-2 rounded-full bg-[var(--accent)]"
                        animate={
                          reduceMotion ? undefined : { opacity: [0.4, 1, 0.4] }
                        }
                        transition={
                          reduceMotion
                            ? undefined
                            : {
                                duration: 1.2,
                                repeat: Infinity,
                                delay: i * 0.16,
                                ease: 'easeInOut',
                              }
                        }
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </div>

            {/* input */}
            <form onSubmit={send} className="tutor-form">
              {errorText && (
                <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <p role="alert" className="text-muted">
                    {errorText}
                  </p>
                  {sendError && (
                    <button
                      type="button"
                      disabled={isRateLimited}
                      className="btn btn-ghost !px-3 !py-1.5 disabled:opacity-50"
                      onClick={() => {
                        inputRef.current?.focus()
                        requestReply([
                          ...messages.slice(0, -1),
                          { ...messages.at(-1), failed: false },
                        ])
                      }}
                    >
                      Reenviar mensagem
                    </button>
                  )}
                </div>
              )}
              <div className="tutor-composer liquid-panel">
                <DockGlass />
                <textarea
                  ref={inputRef}
                  value={input}
                  rows={1}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    ) {
                      e.preventDefault()
                      e.currentTarget.form.requestSubmit()
                    }
                  }}
                  placeholder="Escreva sua dúvida…"
                  aria-label="Mensagem para o Tutor"
                  maxLength={4000}
                />
                <button
                  type="submit"
                  aria-label="Enviar mensagem"
                  disabled={!input.trim() || typing || isRateLimited}
                >
                  <ArrowUp size={21} />
                </button>
              </div>
              <div className="tutor-privacy">
                <ShieldCheck size={14} aria-hidden="true" />A Groq recebe esta
                mensagem, até sete mensagens recentes e o contexto da questão,
                quando houver.
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
