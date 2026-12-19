import React, { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Layers,
  ChartNoAxesCombined,
  RefreshCw,
  KeyRound,
  Trash2,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from '../components/Glyphs.jsx'
import DockGlass from '../components/DockGlass.jsx'
import { useToast } from '../components/Toast.jsx'
import { requestAccount } from '../lib/accountSession.js'
import {
  MAX_ACCOUNT_PASSWORD_BYTES,
  MIN_ACCOUNT_PASSWORD,
  validNewPassword,
} from '../lib/accountPassword.js'

const inputClass =
  'account-input w-full rounded-xl border border-line px-4 py-3 text-base text-fg'

function CodeField({ value, onChange }) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      Código recebido por e-mail
      <input
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        name="code"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6,10}"
        maxLength={10}
        className={inputClass}
      />
    </label>
  )
}

function PasswordField({
  value,
  onChange,
  creating = false,
  disabled = false,
}) {
  const [shown, setShown] = useState(false)
  const Icon = shown ? EyeOff : Eye
  return (
    <div className="grid gap-2 text-sm font-medium">
      <label htmlFor="account-password">
        {creating ? 'Crie uma senha' : 'Senha'}
      </label>
      <div className="relative">
        <input
          id="account-password"
          name="password"
          type={shown ? 'text' : 'password'}
          required
          disabled={disabled}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={creating ? 'new-password' : 'current-password'}
          maxLength={MAX_ACCOUNT_PASSWORD_BYTES}
          minLength={creating ? MIN_ACCOUNT_PASSWORD : undefined}
          aria-describedby={creating ? 'account-password-hint' : undefined}
          className={`${inputClass} !pr-14`}
        />
        <button
          type="button"
          aria-label={shown ? 'Ocultar senha' : 'Mostrar senha'}
          disabled={disabled}
          onClick={() => setShown((current) => !current)}
          className="absolute inset-y-0 right-1 flex w-11 items-center justify-center rounded-lg text-muted hover:text-fg"
        >
          <Icon size={18} aria-hidden="true" />
        </button>
      </div>
      {creating && (
        <p
          id="account-password-hint"
          className="text-xs font-normal text-muted"
        >
          Use pelo menos {MIN_ACCOUNT_PASSWORD} caracteres. Uma frase curta é
          mais fácil de lembrar.
        </p>
      )}
    </div>
  )
}

function AccountHeading({ title = 'Minha conta', email, children }) {
  return (
    <header className="practice-heading">
      <div className="practice-identity">
        <span className="practice-mark" aria-hidden="true">
          <UserRound illustrated size={32} />
        </span>
        <div className="min-w-0">
          <p className="page-kicker">
            {title === 'Minha conta' ? 'Perfil' : 'Minha conta'}
          </p>
          <h1 id="account-gate-title">{title}</h1>
          {email && <p className="profile-email">{email}</p>}
        </div>
      </div>
      {children}
    </header>
  )
}

function StudyLinks() {
  return (
    <aside
      className="liquid-panel profile-links"
      aria-labelledby="account-study"
    >
      <DockGlass />
      <h2 id="account-study">Meu estudo</h2>
      {[
        ['/progresso', 'Ver meu progresso', ChartNoAxesCombined, 'mint'],
        ['/flashcards', 'Revisar flashcards', Layers, 'lavender'],
        ['/privacidade', 'Privacidade e dados', ShieldCheck, 'blue'],
      ].map(([to, label, Icon, tone]) => (
        <Link key={to} className="account-row" to={to}>
          <span className={tone}>
            <Icon illustrated size={20} aria-hidden="true" />
          </span>
          {label}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      ))}
    </aside>
  )
}

function GuestAccount() {
  return (
    <section className="profile-guest" aria-labelledby="account-optional-title">
      <div className="profile-art" aria-hidden="true">
        <div>
          <UserRound size={35} />
          <i />
        </div>
        <span>
          <BookOpen size={30} />
        </span>
      </div>
      <h2 id="account-optional-title">Você pode estudar sem conta</h2>
      <p>
        Resolva questões, revise e use o caderno. Seu progresso fica salvo neste
        navegador.
      </p>
      <Link to="/" className="btn btn-primary">
        Continuar estudando <ArrowRight size={16} aria-hidden="true" />
      </Link>
      <div className="profile-retry">
        <span role="status">Não foi possível consultar a conta agora.</span>
        <button type="button" onClick={() => window.location.reload()}>
          <RefreshCw size={15} />
          Tentar novamente
        </button>
      </div>
    </section>
  )
}

function SignIn({ account }) {
  const { session, loadFailed, updateUser } = account
  const [mode, setMode] = useState('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const signupNeedsCode = session?.signupNeedsCode !== false
  const existingCode = mode === 'signup-code'
  const creating = mode === 'signup' || existingCode
  const confirming = Boolean(sentTo) || existingCode
  const withCode = mode === 'code'

  function switchMode(next) {
    setMode(next)
    setPassword('')
    setSentTo('')
    setCode('')
    setError('')
    setNotice('')
  }

  async function submit(action) {
    setError('')
    setNotice('')
    if (action === 'signup' && !validNewPassword(password)) {
      setError('Escolha uma senha com pelo menos 10 caracteres e até 72 bytes.')
      return
    }
    const body = { action, email: sentTo || email.trim() }
    if (action === 'verify') body.code = code
    if (action === 'signup' || action === 'password-login')
      body.password = password
    setBusy(true)
    try {
      const data = await requestAccount(body)
      if (data.user) {
        setPassword('')
        updateUser(data.user)
      } else if (data.created) {
        switchMode('password')
        setNotice('Conta criada. Entre com seu e-mail e senha.')
      } else if (data.sent) {
        setPassword('')
        setCode('')
        setSentTo(body.email)
        if (action === 'resend-signup' || sentTo)
          setNotice('Confira novamente a caixa de entrada e a pasta de spam.')
      }
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  if (session?.user) return <Navigate to="/conta" replace />

  const submitAction = confirming
    ? 'verify'
    : creating
      ? 'signup'
      : withCode
        ? 'send'
        : 'password-login'
  const submitLabel = confirming
    ? 'Confirmar código'
    : creating
      ? 'Criar conta'
      : withCode
        ? 'Enviar código'
        : 'Entrar'
  const disabled = busy || !session?.available

  return (
    <main className="app-page question-studio studio-home profile-studio">
      <AccountHeading
        title={
          confirming
            ? 'Confirme seu e-mail'
            : creating
              ? 'Crie sua conta'
              : 'Entrar no StudyHub'
        }
      >
        <Link to="/" className="btn btn-ghost">
          <ArrowLeft size={16} aria-hidden="true" />
          Voltar ao início
        </Link>
      </AccountHeading>
      <div className="practice-config profile-grid">
        <section
          className="profile-form liquid-panel"
          aria-labelledby="account-gate-title"
        >
          <DockGlass />
          <div
            className="account-switch"
            role="group"
            aria-label="Tipo de acesso"
          >
            <button
              type="button"
              aria-pressed={!creating}
              disabled={busy}
              onClick={() => switchMode('password')}
            >
              Entrar
            </button>
            <button
              type="button"
              aria-pressed={creating}
              disabled={busy}
              onClick={() => switchMode('signup')}
            >
              Criar conta
            </button>
          </div>
          <div>
            <p className="mt-2 break-words text-sm leading-relaxed text-muted">
              {sentTo ? (
                <>
                  Confira a caixa de entrada de{' '}
                  <strong className="text-fg">{sentTo}</strong> e digite o
                  código. Se não chegar, confira a pasta de spam.
                </>
              ) : existingCode ? (
                'Digite seu e-mail e o código que você já recebeu.'
              ) : creating ? (
                signupNeedsCode ? (
                  'Use seu e-mail e crie uma senha. Depois, confirme o endereço com o código que enviaremos.'
                ) : (
                  'Use seu e-mail e crie uma senha para acessar sua conta.'
                )
              ) : withCode ? (
                'Receba um código por e-mail para acessar uma conta existente.'
              ) : (
                'Acesse sua conta com e-mail e senha.'
              )}
            </p>
          </div>
          {!session && !loadFailed && (
            <p role="status" className="text-sm text-muted">
              Verificando sua sessão…
            </p>
          )}
          {(loadFailed || session?.available === false) && (
            <p role="status" className="account-feedback">
              O acesso à conta está temporariamente indisponível.
            </p>
          )}
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              void submit(submitAction)
            }}
          >
            {!sentTo && (
              <label className="grid gap-2 text-sm font-medium">
                E-mail
                <span className="relative">
                  <Mail
                    size={17}
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <input
                    required
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    disabled={disabled}
                    onChange={(event) => setEmail(event.target.value)}
                    maxLength={254}
                    className={`${inputClass} !pl-11`}
                    placeholder="voce@exemplo.com"
                  />
                </span>
              </label>
            )}
            {confirming && <CodeField value={code} onChange={setCode} />}
            {!confirming && !withCode && (
              <PasswordField
                key={mode}
                value={password}
                onChange={setPassword}
                creating={creating}
                disabled={disabled}
              />
            )}
            {error && (
              <p role="alert" className="account-feedback">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="text-sm text-muted">
                {notice}
              </p>
            )}
            <button
              disabled={disabled}
              className="btn btn-primary w-full disabled:opacity-60"
              type="submit"
            >
              {busy ? 'Aguarde…' : submitLabel}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            {sentTo ? (
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <button
                  type="button"
                  disabled={disabled}
                  className="account-text-link"
                  onClick={() => submit(creating ? 'resend-signup' : 'send')}
                >
                  Reenviar código
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className="account-text-link"
                  onClick={() => switchMode(mode)}
                >
                  Trocar e-mail
                </button>
              </div>
            ) : creating ? (
              signupNeedsCode && (
                <button
                  type="button"
                  disabled={busy}
                  className="account-text-link justify-self-start text-sm"
                  onClick={() =>
                    switchMode(existingCode ? 'signup' : 'signup-code')
                  }
                >
                  {existingCode
                    ? 'Voltar ao cadastro'
                    : 'Já tenho um código de confirmação'}
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={busy}
                className="account-text-link justify-self-start text-sm"
                onClick={() => switchMode(withCode ? 'password' : 'code')}
              >
                {withCode
                  ? 'Voltar para entrada com senha'
                  : 'Entrar com código por e-mail'}
              </button>
            )}
          </form>
          {creating && !confirming && (
            <p className="text-xs leading-relaxed text-muted">
              Ao criar uma conta, você concorda com os{' '}
              <Link to="/termos" className="account-text-link">
                Termos de Uso
              </Link>
              . Veja a{' '}
              <Link to="/privacidade" className="account-text-link">
                Política de Privacidade
              </Link>
              .
            </p>
          )}
        </section>
        <StudyLinks />
      </div>
    </main>
  )
}

function LoginActivity() {
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const date = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  })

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
    <section className="grid gap-4" aria-labelledby="login-monitor-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="login-monitor-title" className="font-semibold">
          Monitor de logins
        </h2>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={loading}
          onClick={refresh}
        >
          {summary ? 'Atualizar' : 'Ver acessos'}
        </button>
      </div>
      {loading && (
        <p role="status" className="text-sm text-muted">
          Buscando acessos…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-fg">
          {error}
        </p>
      )}
      {summary && (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ['Logins em 24 horas', summary.last24Hours],
              ['Logins em 7 dias', summary.last7Days],
              ['Contas únicas em 7 dias', summary.uniqueAccounts7Days],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-line p-3">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="text-sm font-semibold">Acessos mais recentes</h3>
            {summary.recent.length ? (
              <ul className="mt-2 divide-y divide-[var(--line)] text-sm text-muted">
                {summary.recent.map((value, index) => (
                  <li key={`${value}-${index}`} className="py-2">
                    <time dateTime={value}>{date.format(new Date(value))}</time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Nenhum login registrado nos últimos 7 dias.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function AccountSettings({ account }) {
  const toast = useToast()
  const { session, loadFailed, updateUser } = account
  const user = session?.user
  const [deleteReady, setDeleteReady] = useState(false)
  const [deleteCode, setDeleteCode] = useState('')
  const [passwordReady, setPasswordReady] = useState(false)
  const [passwordCode, setPasswordCode] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function accountAction(body) {
    setError('')
    setNotice('')
    if (body.action === 'change-password' && !validNewPassword(body.password)) {
      setError('Escolha uma senha com pelo menos 10 caracteres e até 72 bytes.')
      return
    }
    setBusy(true)
    try {
      const data = await requestAccount(body)
      if (data.signedOut || data.deleted) {
        updateUser(null)
        toast(
          data.deleted ? 'Sua conta foi excluída.' : 'Você saiu da sua conta.',
          'success',
        )
      } else if (data.passwordChanged) {
        setPasswordReady(false)
        setPasswordCode('')
        setPassword('')
        setNotice('Senha atualizada.')
      } else if (data.sent) {
        if (body.action === 'send-delete-code') {
          setDeleteReady(true)
          setDeleteCode('')
        } else if (body.action === 'send-password-code') {
          setPasswordReady(true)
          setPasswordCode('')
        }
        setNotice('Código enviado. Confira o e-mail da sua conta.')
      }
    } catch (failure) {
      if (body.action === 'change-password') setPassword('')
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  if (session?.available && !user) return <SignIn account={account} />

  return (
    <main className="app-page question-studio studio-home profile-studio">
      <AccountHeading email={user?.email}>
        {user && (
          <button
            className="btn btn-ghost sm:ml-auto"
            disabled={busy}
            type="button"
            onClick={() => accountAction({ action: 'logout' })}
          >
            <LogOut size={17} aria-hidden="true" /> Sair
          </button>
        )}
      </AccountHeading>
      {!session && !loadFailed ? (
        <p role="status" className="text-muted">
          Verificando sua sessão…
        </p>
      ) : (
        <div className="practice-config profile-grid">
          {!user ? (
            <GuestAccount />
          ) : (
            <div className="grid min-w-0 gap-5">
              <section
                className="liquid-panel profile-access"
                aria-labelledby="account-access"
              >
                <DockGlass />
                <div className="account-panel-title">
                  <BookOpen illustrated size={21} aria-hidden="true" />
                  <h2
                    id="account-access"
                    className="font-display text-xl font-semibold"
                  >
                    Acesso gratuito
                  </h2>
                </div>
                <p className="mt-3 text-sm text-muted">
                  Você tem acesso gratuito a questões, simulados, caderno e
                  flashcards.
                </p>
              </section>
              <section
                className="account-panel"
                aria-labelledby="account-security"
              >
                <div className="account-panel-title">
                  <ShieldCheck illustrated size={21} aria-hidden="true" />
                  <h2
                    id="account-security"
                    className="font-display text-xl font-semibold"
                  >
                    Acesso e segurança
                  </h2>
                </div>
                <details className="account-detail mt-4">
                  <summary className="cursor-pointer py-3 font-medium">
                    <KeyRound size={18} />
                    Definir ou alterar senha
                  </summary>
                  <form
                    className="grid gap-4 pb-4"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void accountAction(
                        passwordReady
                          ? {
                              action: 'change-password',
                              code: passwordCode,
                              password,
                            }
                          : { action: 'send-password-code' },
                      )
                    }}
                  >
                    <p className="text-sm text-muted">
                      Confirme com um código enviado ao e-mail da conta antes de
                      salvar a nova senha.
                    </p>
                    {passwordReady && (
                      <>
                        <CodeField
                          value={passwordCode}
                          onChange={setPasswordCode}
                        />
                        <PasswordField
                          value={password}
                          onChange={setPassword}
                          creating
                          disabled={busy}
                        />
                      </>
                    )}
                    <div className="flex flex-wrap gap-3">
                      <button
                        disabled={busy}
                        className="btn btn-ghost"
                        type="submit"
                      >
                        {passwordReady ? 'Salvar nova senha' : 'Enviar código'}
                      </button>
                      {passwordReady && (
                        <button
                          disabled={busy}
                          className="account-text-link text-sm"
                          type="button"
                          onClick={() =>
                            accountAction({ action: 'send-password-code' })
                          }
                        >
                          Pedir outro código
                        </button>
                      )}
                    </div>
                  </form>
                </details>
                <details className="account-detail">
                  <summary className="cursor-pointer py-3 font-medium">
                    <Trash2 size={18} />
                    Excluir conta
                  </summary>
                  <form
                    className="grid gap-4 pb-4"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void accountAction(
                        deleteReady
                          ? { action: 'delete', code: deleteCode }
                          : { action: 'send-delete-code' },
                      )
                    }}
                  >
                    <p className="text-sm text-muted">
                      A exclusão da conta é definitiva. Confirme com o código
                      enviado ao seu e-mail.
                    </p>
                    {deleteReady && (
                      <CodeField value={deleteCode} onChange={setDeleteCode} />
                    )}
                    <div className="flex flex-wrap gap-3">
                      <button
                        disabled={busy}
                        className="btn btn-ghost"
                        type="submit"
                      >
                        {deleteReady
                          ? 'Excluir minha conta'
                          : 'Enviar código para excluir'}
                      </button>
                      {deleteReady && (
                        <button
                          disabled={busy}
                          className="account-text-link text-sm"
                          type="button"
                          onClick={() =>
                            accountAction({ action: 'send-delete-code' })
                          }
                        >
                          Pedir outro código
                        </button>
                      )}
                    </div>
                  </form>
                </details>
                {error && (
                  <p role="alert" className="account-feedback mt-3">
                    {error}
                  </p>
                )}
                {(notice || busy) && (
                  <p role="status" className="mt-3 text-sm text-muted">
                    {busy ? 'Aguarde…' : notice}
                  </p>
                )}
              </section>

              {user.canMonitorLogins && (
                <div className="account-panel">
                  <LoginActivity />
                </div>
              )}
            </div>
          )}
          <StudyLinks />
        </div>
      )}
    </main>
  )
}

export default function Conta({ account, loginOnly = false }) {
  return loginOnly ? (
    <SignIn account={account} />
  ) : (
    <AccountSettings account={account} />
  )
}
