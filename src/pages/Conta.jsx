import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import StudyPageHeader from '../components/StudyPageHeader.jsx'

const inputClass = 'w-full rounded-xl border border-line bg-surface px-3 py-2 text-fg'
const actions = {
  'send-delete-code': 'Enviar código para excluir',
  delete: 'Excluir minha conta'
}

async function requestAccount(body, signal) {
  const response = await fetch('/api/auth', {
    cache: 'no-store',
    signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || 'Não foi possível acessar sua conta agora.')
  return data
}

function CodeField({ value, onChange }) {
  return <label className="grid gap-2 text-sm font-medium">
    Código recebido por e-mail
    <input required value={value} onChange={(event) => onChange(event.target.value)} name="code" type="text"
      inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} className={inputClass} />
  </label>
}

function LoginActivity() {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

  async function refresh() {
    setError('')
    setLoading(true)
    try {
      const data = await requestAccount({ action: 'login-summary' })
      setSummary(data.summary)
    } catch (failure) {
      setSummary(null)
      setError(failure.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="grid gap-4 border-t border-line pt-5" aria-labelledby="login-monitor-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="login-monitor-title" className="font-semibold">Monitor de logins</h2>
        <button type="button" className="btn btn-ghost" disabled={loading} onClick={refresh}>
          {summary ? 'Atualizar' : 'Ver acessos'}
        </button>
      </div>
      {loading && <p role="status" className="text-sm text-muted">Buscando acessos…</p>}
      {error && <p role="alert" className="text-sm text-fg">{error}</p>}
      {summary && <>
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            ['Logins em 24 horas', summary.last24Hours],
            ['Logins em 7 dias', summary.last7Days],
            ['Contas únicas em 7 dias', summary.uniqueAccounts7Days]
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line p-3">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h3 className="text-sm font-semibold">Acessos mais recentes</h3>
          {summary.recent.length ? (
            <ul className="mt-2 divide-y divide-[var(--line)] text-sm text-muted">
              {summary.recent.map((value, index) => (
                <li key={`${value}-${index}`} className="py-2"><time dateTime={value}>{date.format(new Date(value))}</time></li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-muted">Nenhum login registrado nos últimos 7 dias.</p>}
        </div>
      </>}
    </section>
  )
}

export default function Conta({ loginOnly = false }) {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [deleteReady, setDeleteReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    requestAccount(undefined, controller.signal).then(setSession).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true)
    })
    return () => controller.abort()
  }, [])

  async function accountAction(body) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await requestAccount(body)
      if (result.user) {
        setSession((previous) => ({ ...previous, user: result.user }))
        setCode('')
        setSentTo('')
        if (loginOnly) navigate('/conta', { replace: true })
      } else if (result.signedOut || result.deleted) {
        setSession((previous) => ({ ...previous, user: null }))
        setEmail('')
        setCode('')
        setSentTo('')
        setDeleteReady(false)
        setNotice(result.deleted ? 'Sua conta foi excluída.' : 'Você saiu da sua conta.')
      } else if (result.sent) {
        if (body.action === 'send-delete-code') setDeleteReady(true)
        else setSentTo(body.email)
        setCode('')
        setNotice('Código enviado. Confira também a pasta de spam.')
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function openBilling(portal) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const path = portal ? '/api/billing-portal' : '/api/checkout'
      const response = await fetch(path, { method: 'POST' })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.url) throw new Error(data?.error || 'Cobrança temporariamente indisponível.')
      const url = new URL(data.url)
      const hostname = portal ? 'billing.stripe.com' : 'checkout.stripe.com'
      if (url.origin !== `https://${hostname}` || url.username || url.password) throw new Error('Não foi possível abrir a cobrança.')
      window.location.assign(url.href)
    } catch (failure) {
      setError(failure.message)
      setBusy(false)
    }
  }

  function submitLogin(event) {
    event.preventDefault()
    void accountAction(sentTo ? { action: 'verify', email: sentTo, code } : { action: 'send', email: email.trim() })
  }

  function submitDeletion(event) {
    event.preventDefault()
    void accountAction(deleteReady ? { action: 'delete', code } : { action: 'send-delete-code' })
  }

  return <main className="mx-auto max-w-3xl px-6 pb-24 pt-36">
    <StudyPageHeader description={loginOnly ? 'Receba um código por e-mail para entrar ou criar sua conta.' : 'Acesse e gerencie sua conta do StudyHub.'}>
      {loginOnly ? 'Entrar no StudyHub' : 'Minha conta'}
    </StudyPageHeader>
    <section className="glass-strong grid gap-5 rounded-2xl p-5 sm:p-7" aria-label="Conta do StudyHub">
      {!session && !loadFailed && <p role="status" className="text-muted">Verificando sua sessão…</p>}
      {(loadFailed || session?.available === false) && <p role="status" className="text-muted">O acesso à conta está indisponível nesta versão.</p>}
      {(session?.available || loginOnly && session) && !session.user && <form className="grid gap-4" onSubmit={submitLogin}>
        {sentTo ? <>
          <p className="break-words text-sm text-muted">Digite o código enviado para {sentTo}.</p>
          <CodeField value={code} onChange={setCode} />
        </> : <label className="grid gap-2 text-sm font-medium">
          E-mail
          <input required type="email" autoComplete="email" value={email} disabled={!session?.available} onChange={(event) => setEmail(event.target.value)}
            maxLength={254} className={inputClass} />
        </label>}
        <div className="flex flex-wrap gap-2">
          <button disabled={busy || !session?.available} className="btn btn-primary" type="submit">{sentTo ? 'Confirmar código' : 'Enviar código'}</button>
          {sentTo && <button disabled={busy} type="button" className="btn btn-ghost" onClick={() => {
            setSentTo('')
            setCode('')
            setError('')
            setNotice('')
          }}>Trocar e-mail ou reenviar</button>}
        </div>
      </form>}
      {session?.user && loginOnly && (
        <div className="grid justify-items-start gap-3">
          <p className="break-words">Você já entrou como <strong>{session.user.email}</strong>.</p>
          <Link to="/conta" className="btn btn-primary">Ir para Minha conta</Link>
        </div>
      )}
      {session?.user && !loginOnly && <>
        <p className="break-words">Conta de <strong>{session.user.email}</strong></p>
        {session.user.plan && <p className="text-sm text-muted">Plano {session.user.plan === 'premium' ? 'premium' : 'gratuito'}</p>}
        <div className="flex flex-wrap gap-2">
          {session.user.canSubscribe && <button disabled={busy} className="btn btn-primary" type="button" onClick={() => openBilling(false)}>Assinar o plano premium</button>}
          {session.user.canManageBilling && <button disabled={busy} className="btn btn-ghost" type="button" onClick={() => openBilling(true)}>Gerenciar assinatura</button>}
          <button disabled={busy} className="btn btn-ghost" type="button" onClick={() => accountAction({ action: 'logout' })}>Sair</button>
        </div>
        <details className="border-t border-line pt-4">
          <summary className="cursor-pointer font-medium">Excluir conta</summary>
          <form className="mt-4 grid gap-4" onSubmit={submitDeletion}>
            <p className="text-sm text-muted">A exclusão da conta é definitiva. Antes, encerre qualquer assinatura ativa no portal de cobrança.</p>
            {deleteReady && <CodeField value={code} onChange={setCode} />}
            <button disabled={busy} className="btn btn-ghost justify-self-start" type="submit">
              {actions[deleteReady ? 'delete' : 'send-delete-code']}
            </button>
          </form>
        </details>
        {session.user.canMonitorLogins && <LoginActivity />}
      </>}
      {error && <p role="alert" className="text-sm text-fg">{error}</p>}
      {(notice || busy) && <p role="status" className="text-sm text-muted">{busy ? 'Aguarde…' : notice}</p>}
    </section>
    <Link to="/" className="btn btn-ghost mt-6">Voltar ao início</Link>
  </main>
}
