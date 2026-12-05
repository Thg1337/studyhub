import { authEnabled, clearSessionCookie, getAuthenticatedUser, isAccountOrigin, readAccessToken, setSessionCookie, supabaseAuth } from './_auth.js'
import { reserveIpRequest } from './_usageBudget.js'
import { assertBillingCanDelete, getBillingCustomer, getUserPlan, isBillingConfigured } from './_billing.js'
import { canMonitorLogins, getLoginSummary, recordLogin } from './_loginActivity.js'
import { MAX_ACCOUNT_PASSWORD_BYTES, validNewPassword } from '../src/lib/accountPassword.js'

const unavailable = (res) => res.status(503).json({ error: 'O acesso à conta está temporariamente indisponível.' })
const invalidCode = (res) => res.status(400).json({ error: 'Código inválido ou expirado. Confira o e-mail ou peça um novo código.' })
const missingSession = (res) => res.status(401).json({ error: 'Entre na sua conta para continuar.' })
const methodFields = {
  send: ['email'],
  signup: ['email', 'password'],
  'resend-signup': ['email'],
  'password-login': ['email', 'password'],
  'login-summary': [],
  verify: ['email', 'code'],
  logout: [],
  'send-delete-code': [],
  'send-password-code': [],
  'change-password': ['password', 'code'],
  delete: ['code']
}

function parseAction(req) {
  const type = req.headers?.['content-type']
  if (typeof type !== 'string' || type.split(';')[0].trim().toLowerCase() !== 'application/json') return null
  const body = req.body
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.action !== 'string' || !Object.hasOwn(methodFields, body.action)) return null
  const fields = methodFields[body.action]
  if (Object.keys(body).length !== fields.length + 1 || fields.some((field) => typeof body[field] !== 'string')) return null
  const email = body.email?.trim().toLowerCase()
  if (fields.includes('email') && (body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email))) return null
  if (fields.includes('code') && !/^\d{6,10}$/.test(body.code)) return null
  const password = body.password
  if (fields.includes('password')) {
    if (!password.length || password.includes('\u0000') || Buffer.byteLength(password) > MAX_ACCOUNT_PASSWORD_BYTES) return null
    if (body.action !== 'password-login' && !validNewPassword(password)) return null
  }
  return { action: body.action, email, code: body.code, password }
}

function isRateLimited(status) {
  return status === 429
}

function rateLimited(res) {
  return res.status(429).json({ error: 'Muitas tentativas. Aguarde um pouco e tente novamente.' })
}

async function emailSendFailure(res, upstream, signupRequest = false) {
  const details = await upstream.json().catch(() => null)
  const code = upstream.headers.get('x-sb-error-code') || details?.error_code || details?.code
  if (isRateLimited(upstream.status)) {
    if (code !== 'over_email_send_rate_limit') return rateLimited(res)
    const message = details?.message || details?.msg
    const projectLimit = typeof message === 'string' && message.trim().toLowerCase() === 'email rate limit exceeded'
    const error = projectLimit
      ? 'O serviço de e-mail atingiu o limite de envios. Use o código que já recebeu ou tente mais tarde.'
      : 'Aguarde antes de pedir outro código. Se já recebeu um, você pode usá-lo agora.'
    return res.status(429).json({ error })
  }
  if (code === 'email_address_not_authorized') {
    return res.status(403).json({ error: 'O envio de códigos para este endereço está indisponível neste ambiente.' })
  }
  const hiddenErrors = signupRequest ? ['user_already_exists', 'email_exists'] : ['otp_disabled', 'user_not_found']
  if (hiddenErrors.includes(code)) {
    return res.status(200).json({ sent: true })
  }
  if (!signupRequest) return unavailable(res)
  if (code === 'weak_password') {
    return res.status(400).json({ error: 'Escolha uma senha mais forte. Prefira uma frase longa e difícil de adivinhar.' })
  }
  return res.status(400).json({ error: 'Não foi possível iniciar o cadastro. Confira os dados ou tente entrar com sua conta.' })
}

async function sendCode(res, email) {
  const upstream = await supabaseAuth('/otp', { method: 'POST', data: { email, create_user: false } })
  if (upstream.status >= 500) return unavailable(res)
  if (!upstream.ok) return await emailSendFailure(res, upstream)
  return res.status(200).json({ sent: true })
}

function verifyCode(email, code) {
  return supabaseAuth('/verify', { method: 'POST', data: { email, token: code, type: 'email' } })
}

function requestPasswordSession(email, password) {
  return supabaseAuth('/token?grant_type=password', { method: 'POST', data: { email, password } })
}

async function accountView(user) {
  if (!user) return null
  const [plan, customer] = await Promise.all([
    getUserPlan(user.id).catch(() => null),
    getBillingCustomer(user.id).catch(() => null)
  ])
  return {
    email: user.email,
    plan,
    canSubscribe: isBillingConfigured() && plan === 'free' && !customer?.deleting,
    canManageBilling: Boolean(customer?.stripe_customer_id),
    ...(canMonitorLogins(user.id) && { canMonitorLogins: true })
  }
}

async function finishSignIn(res, data, email) {
  if (!data?.user?.id || !data.user.email_confirmed_at || typeof data.user.email !== 'string' ||
    data.user.email.toLowerCase() !== email || data.user.is_anonymous === true) return unavailable(res)
  setSessionCookie(res, data.access_token, data.expires_in)
  const [user] = await Promise.all([
    accountView(data.user),
    recordLogin(data.user.id).catch(() => console.warn('studyhub.login.activity_unavailable'))
  ])
  return res.status(200).json({ user })
}

async function createLocalAccount(res, email, password) {
  const created = await supabaseAuth('/admin/users', {
    method: 'POST', admin: true, data: { email, password, email_confirm: true }
  })
  if (isRateLimited(created.status)) return rateLimited(res)
  if (!created.ok) {
    if (created.status >= 500) return unavailable(res)
    const details = await created.json().catch(() => null)
    const code = created.headers.get('x-sb-error-code') || details?.error_code || details?.code
    if (['email_exists', 'user_already_exists'].includes(code)) {
      return res.status(409).json({ error: 'Este e-mail já está cadastrado. Entre com a sua senha ou use outro e-mail para testar.' })
    }
    if ([401, 403].includes(created.status)) return unavailable(res)
    return res.status(400).json({ error: 'Não foi possível criar a conta. Confira o e-mail e escolha uma senha forte.' })
  }

  const signedIn = await requestPasswordSession(email, password).catch(() => null)
  if (!signedIn?.ok) return res.status(200).json({ created: true })
  return await finishSignIn(res, await signedIn.json(), email)
}

export default async function handler(req, res, { localSignupWithoutEmail = false } = {}) {
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Método não permitido.' })
  const skipEmail = localSignupWithoutEmail === true && process.env.NODE_ENV === 'development' &&
    process.env.VERCEL !== '1' && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)

  try {
    if (req.method === 'GET') {
      if (!authEnabled()) return res.status(200).json({ available: false, user: null })
      const user = await getAuthenticatedUser(req)
      return res.status(200).json({ available: true, user: await accountView(user), ...(skipEmail && { signupNeedsCode: false }) })
    }

    if (!authEnabled()) return unavailable(res)
    if (!isAccountOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' })
    const input = parseAction(req)
    if (!input) return res.status(400).json({ error: 'Confira os dados e tente novamente.' })
    const { action, email, code, password } = input

    if (action === 'logout') {
      // This app does not keep refresh tokens. Remove its cookie even if Supabase is down.
      clearSessionCookie(res)
      const accessToken = readAccessToken(req)
      if (accessToken) await supabaseAuth('/logout?scope=local', { method: 'POST', accessToken }).catch(() => {})
      return res.status(200).json({ signedOut: true })
    }

    const limit = await reserveIpRequest(req, 'auth')
    if (limit === 'limited') return rateLimited(res)
    if (limit === 'unavailable' || (limit === 'unconfigured' && process.env.NODE_ENV === 'production')) return unavailable(res)

    if (action === 'login-summary') {
      const user = await getAuthenticatedUser(req)
      if (!user) return missingSession(res)
      if (!canMonitorLogins(user.id)) return res.status(403).json({ error: 'Acesso reservado à administração.' })
      return res.status(200).json({ summary: await getLoginSummary() })
    }
    if (action === 'send') return await sendCode(res, email)
    if (action === 'signup' && skipEmail) return await createLocalAccount(res, email, password)
    if (action === 'signup' || action === 'resend-signup') {
      const signup = action === 'signup'
      const upstream = await supabaseAuth(signup ? '/signup' : '/resend', {
        method: 'POST', data: signup ? { email, password } : { email, type: 'signup' }
      })
      if (!upstream.ok) {
        if (upstream.status >= 500) return unavailable(res)
        return await emailSendFailure(res, upstream, true)
      }
      return res.status(200).json({ sent: true })
    }
    if (action === 'password-login') {
      const upstream = await requestPasswordSession(email, password)
      if (isRateLimited(upstream.status)) return rateLimited(res)
      if ([400, 401, 403, 422].includes(upstream.status)) {
        return res.status(401).json({ error: 'Confira o e-mail e a senha. Se ainda não confirmou o endereço, entre com um código.' })
      }
      if (!upstream.ok) return unavailable(res)
      return await finishSignIn(res, await upstream.json(), email)
    }
    if (action === 'verify') {
      const upstream = await verifyCode(email, code)
      if (isRateLimited(upstream.status)) return rateLimited(res)
      if ([400, 401, 403, 422].includes(upstream.status)) return invalidCode(res)
      if (!upstream.ok) return unavailable(res)
      return await finishSignIn(res, await upstream.json(), email)
    }

    const user = await getAuthenticatedUser(req)
    if (!user) return missingSession(res)
    if (action === 'send-password-code') return await sendCode(res, user.email)
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY && action !== 'change-password') return unavailable(res)
    if (action === 'send-delete-code') return await sendCode(res, user.email)

    const confirmation = await verifyCode(user.email, code)
    if (isRateLimited(confirmation.status)) return rateLimited(res)
    if ([400, 401, 403, 422].includes(confirmation.status)) return invalidCode(res)
    if (!confirmation.ok) return unavailable(res)
    const { user: verifiedUser, access_token: accessToken, expires_in: expiresIn } = await confirmation.json()
    if (!verifiedUser?.email_confirmed_at || verifiedUser.id !== user.id) return invalidCode(res)

    if (action === 'change-password') {
      if (!accessToken) return unavailable(res)
      const changed = await supabaseAuth('/user', { method: 'PUT', data: { password }, accessToken })
      if (isRateLimited(changed.status)) return rateLimited(res)
      if (!changed.ok) {
        if (changed.status >= 500) return unavailable(res)
        return res.status(400).json({ error: 'Escolha uma senha nova e peça outro código para tentar novamente.' })
      }
      setSessionCookie(res, accessToken, expiresIn)
      return res.status(200).json({ passwordChanged: true })
    }

    await assertBillingCanDelete(user.id)
    const deleted = await supabaseAuth(`/admin/users/${encodeURIComponent(user.id)}`, { method: 'DELETE', admin: true })
    if (!deleted.ok && deleted.status !== 404) return unavailable(res)
    clearSessionCookie(res)
    return res.status(200).json({ deleted: true })
  } catch (error) {
    if (error?.code === 'billing_active') return res.status(409).json({ error: 'Encerre sua assinatura no portal de cobrança antes de excluir a conta.' })
    if (error?.code === 'billing_deletion_pending') return res.status(409).json({ error: 'Já há uma exclusão em andamento. Aguarde e atualize a página.' })
    return unavailable(res)
  }
}
