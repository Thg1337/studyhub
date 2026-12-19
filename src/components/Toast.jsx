import React from 'react'
import { useStudyMotion } from '../lib/motion.js'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle2, XCircle, Info, X } from './Glyphs.jsx'

const ToastContext = React.createContext(null)

function fieldError(field) {
  const reason = field.validity
  if (reason.badInput) return 'Digite um número válido.'
  if (reason.valueMissing) return 'Preencha este campo para continuar.'
  if (reason.tooShort) return `Use pelo menos ${field.minLength} caracteres.`
  if (reason.rangeUnderflow) return `O valor mínimo é ${field.min}.`
  if (reason.rangeOverflow) return `O valor máximo é ${field.max}.`
  if (reason.stepMismatch)
    return 'Escolha um valor dentro do intervalo permitido.'
  if (field.type === 'email') return 'Digite um e-mail válido.'
  if (field.name === 'code') return 'Digite o código de 6 a 10 dígitos.'
  return 'Confira o valor deste campo.'
}

export function StudyShell({ children }) {
  const show = useToast()
  function onInvalid(event) {
    event.preventDefault()
    const field = event.target
    if (field.form && field.form.querySelector(':invalid') !== field) return
    field.focus()
    show(fieldError(field), 'error')
  }
  return (
    <div
      className="workspace-shell relative min-h-screen"
      onInvalidCapture={onInvalid}
    >
      {children}
    </div>
  )
}

export function ToastProvider({ children }) {
  const { panel: toastMotion } = useStudyMotion()
  const [toasts, setToasts] = React.useState([])

  const show = React.useCallback((message, type = 'info', duration = 3500) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), duration)
  }, [])

  const remove = (id) => setToasts((t) => t.filter((x) => x.id !== id))

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div className="pointer-events-none fixed bottom-6 right-4 max-w-[calc(100vw-2rem)] z-[70] space-y-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              {...toastMotion}
              className="glass-sheet pointer-events-auto flex min-w-[220px] items-center gap-3 rounded-2xl border border-line bg-[var(--bg-raised)] px-4 py-3 shadow-[var(--shadow-soft)]"
            >
              {t.type === 'success' && (
                <CheckCircle2 className="h-5 w-5 text-accent" />
              )}
              {t.type === 'error' && (
                <XCircle className="h-5 w-5 text-[var(--danger)]" />
              )}
              {t.type === 'info' && <Info className="h-5 w-5 text-accent" />}
              <span
                aria-live={t.type === 'error' ? 'assertive' : 'polite'}
                className="flex-1 text-sm text-fg"
              >
                {t.message}
              </span>
              <button
                onClick={() => remove(t.id)}
                aria-label="Fechar aviso"
                className="inline-flex items-center justify-center text-muted hover:text-fg"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx.show
}
