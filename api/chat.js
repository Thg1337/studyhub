import { getAuthenticatedUser, isAccountOrigin } from './_auth.js'
import { getUserPlan } from './_billing.js'
import { nextDailyReset, reserveChatRequest, reserveIpRequest, reserveUserDailyRequest, reserveUserRequest } from './_usageBudget.js'
import { reportProvider, sendProviderError } from './_provider.js'
import { systemForTask } from './_chatPrompts.js'

function sanitizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length > 40) return null
  if (messages.some((message) => !message || typeof message !== 'object' || Array.isArray(message))) return null
  if (messages.some((message) => Object.keys(message).some((key) => !['role', 'content'].includes(key)))) return null
  if (messages.some(({ role, content }) => !['user', 'assistant'].includes(role) ||
    typeof content !== 'string' || content.length > 4000)) return null
  if (messages.reduce((total, m) => total + m.content.length, 0) > 40000) return null
  return messages
    .filter((m) => m.content.trim().length > 0)
}

const MODEL = 'openai/gpt-oss-20b'
const REQUEST_FIELDS = new Set(['messages', 'task', 'kind', 'count', 'context', 'temperature', 'max_tokens'])
const MAX_REQUEST_BYTES = 176_000

const UPSTREAM_TIMEOUT_MS = 25000

export function createChatHandler({ authenticate = getAuthenticatedUser, readPlan = getUserPlan } = {}) {
  return (req, res) => handleChat(req, res, authenticate, readPlan)
}

export default createChatHandler()

async function handleChat(req, res, authenticate, readPlan) {
  res.setHeader?.('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  if (!isAccountOrigin(req)) return res.status(403).json({ error: 'Origem não permitida' })

  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    res.status(503).json({ error: 'IA temporariamente indisponível' })
    return
  }

  if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type'] || '')) {
    return res.status(415).json({ error: 'Use application/json' })
  }
  const body = req.body
  if (Number(req.headers?.['content-length']) > MAX_REQUEST_BYTES ||
    !body || typeof body !== 'object' || Array.isArray(body) ||
    Object.keys(body).some((key) => !REQUEST_FIELDS.has(key))) {
    res.status(400).json({ error: 'Corpo da requisição inválido' })
    return
  }
  const messages = sanitizeMessages(body.messages)
  const { task, kind, count, context, temperature = 0.7, max_tokens = 1024 } = body
  const validOptions = typeof task === 'string' &&
    (kind === undefined || typeof kind === 'string' && kind.length <= 16 && ['favorite', 'material'].includes(task)) &&
    (count === undefined || task === 'flashcards' && Number.isInteger(count)) &&
    (context === undefined || task === 'tutor' && typeof context === 'string' && context.length <= 3500) &&
    Number.isFinite(temperature) && temperature >= 0 && temperature <= 2 &&
    Number.isInteger(max_tokens) && max_tokens >= 1 && max_tokens <= 3000
  const system = validOptions ? systemForTask(body) : null
  if (!system || !messages?.length || messages.at(-1).role !== 'user' ||
    (task === 'tutor' ? messages.length > 8 : messages.length !== 1) ||
    Buffer.byteLength(JSON.stringify(body)) > MAX_REQUEST_BYTES) {
    res.status(400).json({ error: 'Mensagens inválidas ou acima do limite' })
    return
  }
  const finalMessages = [{ role: 'system', content: system }, ...messages]
  if (context) {
    const last = finalMessages.at(-1)
    finalMessages[finalMessages.length - 1] = {
      role: 'user',
      content: JSON.stringify({ contextoDaQuestao: context, pergunta: last.content })
    }
  }

  const startedAt = Date.now()
  const now = new Date(startedAt)
  const nextMinute = new Date((Math.floor(startedAt / 60000) + 1) * 60000).toUTCString()
  const requiresBudget = process.env.NODE_ENV === 'production'
  const unavailable = (status) => status === 'unavailable' || (requiresBudget && status === 'unconfigured')
  const unavailableResponse = () => sendProviderError(res, 503, 'budget_unavailable', 'IA temporariamente indisponível')
  const shortLimit = () => sendProviderError(res, 429, 'chat_rate_limit', 'Aguarde para fazer outra solicitação', nextMinute)
  const ipRate = await reserveIpRequest(req, 'chat', process.env, now)
  if (ipRate === 'limited') return shortLimit()
  if (unavailable(ipRate)) return unavailableResponse()

  let user
  let plan
  try {
    user = await authenticate(req)
    if (!user) return res.status(401).json({ code: 'sign_in_required', error: 'Entre na sua conta para usar a IA' })
    plan = await readPlan(user.id)
    if (plan !== 'free' && plan !== 'premium') return unavailableResponse()
  } catch {
    return unavailableResponse()
  }

  const userRate = await reserveUserRequest(user.id, process.env, now)
  if (userRate === 'limited') return shortLimit()
  if (unavailable(userRate)) return unavailableResponse()
  const userDaily = await reserveUserDailyRequest(user.id, plan, process.env, now)
  if (userDaily === 'limited') {
    return sendProviderError(res, 429, 'chat_daily_limit', 'Limite diário da IA atingido', nextDailyReset(now, 'chat').toUTCString())
  }
  if (unavailable(userDaily)) return unavailableResponse()

  const budget = await reserveChatRequest(process.env, now)
  if (budget === 'limited') {
    reportProvider('chat', startedAt, 429, 'chat_daily_limit')
    return sendProviderError(res, 429, 'chat_daily_limit', 'Limite diário da IA atingido', nextDailyReset(now, 'chat').toUTCString())
  }
  if (unavailable(budget)) {
    reportProvider('chat', startedAt, 503, 'budget_unavailable')
    return unavailableResponse()
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model: MODEL, messages: finalMessages, temperature, max_tokens }),
      signal: controller.signal
    })

    if (r.status === 429) {
      reportProvider('chat', startedAt, 429, 'chat_provider_rate_limit')
      return sendProviderError(res, 429, 'chat_provider_rate_limit', 'Limite de uso da IA atingido', r.headers?.get?.('Retry-After'))
    }
    if (!r.ok) {
      reportProvider('chat', startedAt, 502, 'provider_error')
      return sendProviderError(res, 502, 'provider_error', 'Falha no provedor de IA')
    }
    const data = await r.json()
    if (!Array.isArray(data?.choices)) {
      reportProvider('chat', startedAt, 502, 'provider_payload')
      return sendProviderError(res, 502, 'provider_payload', 'Resposta inválida do provedor de IA')
    }
    reportProvider('chat', startedAt, 200, 'ok')
    return res.status(200).json({ choices: data.choices.slice(0, 1).map((choice) => ({
      finish_reason: choice?.finish_reason,
      message: { content: choice?.message?.content }
    })) })
  } catch (e) {
    if (e?.name === 'AbortError') {
      reportProvider('chat', startedAt, 504, 'provider_timeout')
      return sendProviderError(res, 504, 'provider_timeout', 'Tempo esgotado ao consultar a IA')
    }
    reportProvider('chat', startedAt, 502, 'provider_error')
    return sendProviderError(res, 502, 'provider_error', 'Falha no provedor de IA')
  } finally {
    clearTimeout(timeout)
  }
}
