import { authEnabled, clearSessionCookie, getAuthenticatedUser, isAccountOrigin, readAccessToken, setSessionCookie, supabaseAuth } from './_auth.js'
import { reserveIpRequest } from './_usageBudget.js'
import { assertBillingCanDelete, getBillingCustomer, getUserPlan, isBillingConfigured } from './_billing.js'
import { canMonitorLogins, getLoginSummary, recordLogin } from './_loginActivity.js'

const unavailable = (res) => res.status(503).json({ error: 'O acesso à conta está temporariamente indisponível.' })
const invalidCode = (res) => res.status(400).json({ error: 'Código inválido ou expirado. Confira o e-mail ou peça um novo código.' })
const missingSession = (res) => res.status(401).json({ error: 'Entre na sua conta para continuar.' })
const methodFields = {
  send: ['email'],
  'login-summary': [],
  verify: ['email', 'code'],
  logout: [],
  'send-delete-code': [],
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
  return { action: body.action, email, code: body.code }
}

function isRateLimited(status) {
  return status === 429
}

function rateLimited(res) {
  return res.status(429).json({ error: 'Muitas tentativas. Aguarde pelo menos um minuto e tente novamente.' })
}

async function sendCode(res, email, createUser) {
  const upstream = await supabaseAuth('/otp', { method: 'POST', data: { email, create_user: createUser } })
  if (isRateLimited(upstream.status)) return rateLimited(res)
  if (!upstream.ok) return unavailable(res)
  return res.status(200).json({ sent: true })
}

function verifyCode(email, code) {
  return supabaseAuth('/verify', { method: 'POST', data: { email, token: code, type: 'email' } })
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

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Método não permitido.' })

  try {
    if (req.method === 'GET') {
      if (!authEnabled()) return res.status(200).json({ available: false, user: null })
      const user = await getAuthenticatedUser(req)
      return res.status(200).json({ available: true, user: await accountView(user) })
    }

    if (!authEnabled()) return unavailable(res)
    if (!isAccountOrigin(req)) return res.status(403).json({ error: 'Origem não permitida.' })
    const input = parseAction(req)
    if (!input) return res.status(400).json({ error: 'Confira os dados e tente novamente.' })
    const { action, email, code } = input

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
    if (action === 'send') return await sendCode(res, email, true)
    if (action === 'verify') {
      const upstream = await verifyCode(email, code)
      if (isRateLimited(upstream.status)) return rateLimited(res)
      if ([400, 401, 403, 422].includes(upstream.status)) return invalidCode(res)
      if (!upstream.ok) return unavailable(res)
      const data = await upstream.json()
      if (!data.user?.id || !data.user.email_confirmed_at || typeof data.user.email !== 'string' || data.user.email.toLowerCase() !== email || data.user.is_anonymous === true) return unavailable(res)
      setSessionCookie(res, data.access_token, data.expires_in)
      const [user] = await Promise.all([
        accountView(data.user),
        recordLogin(data.user.id).catch(() => console.warn('studyhub.login.activity_unavailable'))
      ])
      return res.status(200).json({ user })
    }

    const user = await getAuthenticatedUser(req)
    if (!user) return missingSession(res)
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return unavailable(res)
    if (action === 'send-delete-code') return await sendCode(res, user.email, false)

    const confirmation = await verifyCode(user.email, code)
    if (isRateLimited(confirmation.status)) return rateLimited(res)
    if ([400, 401, 403, 422].includes(confirmation.status)) return invalidCode(res)
    if (!confirmation.ok) return unavailable(res)
    const { user: verifiedUser } = await confirmation.json()
    if (!verifiedUser?.email_confirmed_at || verifiedUser.id !== user.id) return invalidCode(res)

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
