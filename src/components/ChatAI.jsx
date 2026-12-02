import React from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { X, Send, Sparkles, Bot, User } from 'lucide-react'
import LoadBoundary from './LoadBoundary.jsx'
import { askAI } from '../lib/ai.js'
import useModalFocus from '../lib/useModalFocus.js'

const AIResponse = React.lazy(() => import('./AIResponse.jsx'))

const SYSTEM_PROMPT = `Você é um tutor de estudos amigável, didático e paciente. Responda em português do Brasil.
Simplifique conceitos, use exemplos claros e curtos. Se o aluno errar, corrija com gentileza.
Mantenha respostas concisas (até ~120 palavras) e focadas no aprendizado.
Você recebe somente texto. Quando a pergunta depender de uma figura ausente, explique a limitação e peça ao aluno que descreva a figura. Preserve qualquer orientação de dica sem revelar o gabarito.
Organize em parágrafos curtos ou passos numerados com Markdown simples. Coloque fórmulas entre $...$ ou $$...$$, confira as contas e não use comandos LaTeX fora das fórmulas.`

export default function ChatAI({ open, onClose, context, returnFocusTo }) {
  const [messages, setMessages] = React.useState([])
  const [input, setInput] = React.useState('')
  const [typing, setTyping] = React.useState(false)
  const [sendError, setSendError] = React.useState(null)
  const [cooldown, setCooldown] = React.useState(null)
  const reduceMotion = useReducedMotion()
  const scrollRef = React.useRef(null)
  const dialogRef = React.useRef(null)
  const closeButtonRef = React.useRef(null)
  const inputRef = React.useRef(null)
  const requestRef = React.useRef(null)
  const followScroll = React.useRef(true)
  const isRateLimited = cooldown?.retryAt > Date.now()
  const errorText = isRateLimited ? cooldown.message : sendError?.retryAt
    ? 'O período de espera terminou. Você já pode tentar novamente.' : sendError?.message
  useModalFocus(open, dialogRef, closeButtonRef, onClose, returnFocusTo)

  React.useEffect(() => {
    followScroll.current = true
    setTyping(false)
    setSendError(null)
    setInput('')
    setMessages([{
      role: 'assistant',
      text: context ? 'Recebi o contexto em texto. O que você gostaria de entender?' : 'Olá! Em qual assunto você gostaria de ajuda?'
    }])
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
      if (remaining > 0) timer = setTimeout(checkRetryTime, Math.min(remaining, 2147483647))
      else setCooldown(null)
    }
    checkRetryTime()
    return () => clearTimeout(timer)
  }, [cooldown])

  React.useEffect(() => {
    if (open && followScroll.current && scrollRef.current) {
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
      const systemContent = context
        ? `${SYSTEM_PROMPT}\n\nContexto atual (questão/assunto que o aluno está estudando):\n${context}`
        : SYSTEM_PROMPT
      const apiMessages = nextMessages.slice(1)
        .filter((message) => !message.failed)
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.text }))

      const reply = await askAI([{ role: 'system', content: systemContent }, ...apiMessages], {
        max_tokens: 900,
        signal: controller.signal
      })
      if (requestRef.current !== controller) return
      setMessages((history) => [...history, { role: 'assistant', text: reply, renderMarkdown: true }])
    } catch (err) {
      if (requestRef.current === controller) {
        setMessages((history) => [...history.slice(0, -1), { ...history.at(-1), failed: true }])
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
        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.3 }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 md:p-8"
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-white dark:bg-ink-950/80"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="studyhub-tutor-title"
            initial={reduceMotion ? false : { y: 16, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 16, scale: 0.97, opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-3xl h-[85vh] supports-[height:100dvh]:h-[85dvh] glass-strong rounded-3xl flex flex-col overflow-hidden shadow-glowv"
          >
            {/* header */}
              <div className="px-6 py-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-neon-cyan to-neon-violet flex items-center justify-center">
                  <Bot className="w-5 h-5 text-ink-950" />
                </div>
                <div>
                  <div id="studyhub-tutor-title" className="font-display font-bold">Tutor IA</div>
                  <div className="text-xs text-muted">Ajuda por texto</div>
                </div>
              </div>
              <button type="button" ref={closeButtonRef} onClick={onClose} aria-label="Fechar tutor IA" className="p-2 rounded-xl hover:bg-white/10 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            {context && <p className="px-6 py-2 text-xs text-neon-cyan border-b border-white/10">Tutor com contexto da questão atual</p>}

            {/* messages */}
            <div ref={scrollRef} role="log" aria-label="Conversa com o Tutor" className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-4" onScroll={(event) => {
              const panel = event.currentTarget
              followScroll.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 32
            }}>
              <AnimatePresence initial={false}>
                {messages.map((m, i) => (
                  <motion.div
                    key={i}
                    initial={reduceMotion ? false : { y: 8, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {m.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-neon-cyan to-neon-violet flex items-center justify-center shrink-0">
                        <Bot className="w-4 h-4 text-ink-950" />
                      </div>
                    )}
                    <div
                      className={`min-w-0 max-w-[90%] sm:max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                        m.role === 'user'
                          ? 'bg-neon-cyan text-ink-950 rounded-br-sm'
                          : 'glass rounded-bl-sm'
                      }`}
                    >
                      {m.renderMarkdown ? (
                        <LoadBoundary fallback={<p className="whitespace-pre-wrap break-words">{m.text}</p>}>
                          <React.Suspense fallback={<p className="whitespace-pre-wrap break-words">{m.text}</p>}>
                            <div className="tutor-response-enter"><AIResponse text={m.text} /></div>
                          </React.Suspense>
                        </LoadBoundary>
                      ) : <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                      {m.failed && <p className="mt-1 text-xs font-semibold">Sem resposta</p>}
                    </div>
                    {m.role === 'user' && (
                      <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {typing && (
                <motion.div
                  initial={reduceMotion ? false : { y: 8 }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.15 }}
                  className="flex gap-3"
                >
                  <span className="sr-only" role="status">Aguardando resposta do tutor…</span>
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-neon-cyan to-neon-violet flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-ink-950" />
                  </div>
                  <div className="glass rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
                    {[0, 1, 2].map((i) => (
                      <motion.span
                        key={i}
                        className="w-2 h-2 rounded-full bg-neon-cyan"
                        animate={reduceMotion ? undefined : { y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
                        transition={reduceMotion ? undefined : { duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </div>

            {/* input */}
            <form onSubmit={send} className="p-4 border-t border-gray-200 dark:border-white/10">
              {errorText && (
                <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <p role="alert" className="text-muted">{errorText}</p>
                  {sendError && <button type="button" disabled={isRateLimited} className="btn btn-ghost !px-3 !py-1.5 disabled:opacity-50" onClick={() => {
                    inputRef.current?.focus()
                    requestReply([...messages.slice(0, -1), { ...messages.at(-1), failed: false }])
                  }}>Reenviar mensagem</button>}
                </div>
              )}
              <div className="flex items-center gap-2 glass rounded-2xl px-4 py-2">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Pergunte algo ao tutor..."
                  aria-label="Mensagem para o Tutor"
                  maxLength={4000}
                  className="min-w-0 flex-1 bg-transparent outline-none text-sm py-2 placeholder:text-gray-400 dark:text-white/85"
                />
                <button
                  type="submit"
                  aria-label="Enviar mensagem"
                  disabled={!input.trim() || typing || isRateLimited}
                  className="shrink-0 w-9 h-9 rounded-xl bg-gradient-to-r from-neon-cyan to-neon-violet flex items-center justify-center text-ink-950 hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-start gap-2 mt-2 text-[11px] text-gray-600 dark:text-white/65">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" /> A Groq recebe esta mensagem, até sete mensagens recentes e o contexto da questão, quando houver.
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
