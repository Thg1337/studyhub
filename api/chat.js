import { createOriginChecker } from './_origin.js'
import { nextChatIpReset, nextDailyReset, reserveChatRequest } from './_usageBudget.js'
import { reportProvider, sendProviderError } from './_provider.js'
import { systemForTask } from './_chatPrompts.js'

const isAllowedOrigin = createOriginChecker()

function sanitizeMessages(messages) {
  if (!Array.isArray(messages) || messages.length > 40) return null
  if (messages.some((m) => typeof m?.content !== 'string' || m.content.length > 4000)) return null
  if (messages.reduce((total, m) => total + m.content.length, 0) > 40000) return null
  return messages
    .map((m) => {
      const role = m?.role === 'assistant' ? 'assistant' : 'user'
      return { role, content: m.content }
    })
    .filter((m) => m.content.trim().length > 0)
}

const MODEL = 'openai/gpt-oss-20b'

const UPSTREAM_TIMEOUT_MS = 25000

export default async function handler(req, res) {
  if (!isAllowedOrigin(req)) {
    res.status(403).json({ error: 'Origem não permitida' })
    return
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    res.status(500).json({ error: 'GROQ_API_KEY não configurada no servidor' })
    return
  }

  const body = req.body || {}
  const messages = sanitizeMessages(body.messages)
  if (!messages || messages.length === 0 || typeof body.system !== 'undefined' && (typeof body.system !== 'string' || body.system.length > 4000)) {
    res.status(400).json({ error: 'Mensagens inválidas ou acima do limite' })
    return
  }
  const hasTask = body.task !== undefined
  if (hasTask && typeof body.task !== 'string') {
    return res.status(400).json({ error: 'Solicitação de IA inválida' })
  }
  const system = hasTask ? systemForTask(body) : String(body.system || '').trim()
  if (hasTask && (!system || messages.at(-1).role !== 'user' ||
    (body.task === 'tutor' ? messages.length > 8 : messages.length !== 1) ||
    (body.context !== undefined && (body.task !== 'tutor' || typeof body.context !== 'string' || body.context.length > 3500)))) {
    return res.status(400).json({ error: 'Solicitação de IA inválida' })
  }
  if (hasTask && body.context) {
    messages[messages.length - 1] = {
      role: 'user', content: JSON.stringify({ contextoDaQuestao: body.context, pergunta: messages.at(-1).content })
    }
  }
  const finalMessages = system ? [{ role: 'system', content: system }, ...messages] : messages

  if (body.model && body.model !== MODEL) {
    res.status(400).json({ error: 'Modelo não permitido' })
    return
  }
  const requestedTemperature = body.temperature == null ? 0.7 : Number(body.temperature)
  const temperature = Number.isFinite(requestedTemperature)
    ? Math.min(2, Math.max(0, requestedTemperature))
    : 0.7
  const max_tokens = Math.min(3000, Math.max(1, Math.trunc(Number(body.max_tokens)) || 1024))

  const startedAt = Date.now()
  const now = new Date(startedAt)
  const budget = await reserveChatRequest(process.env, now, req)
  if (budget === 'ip_limited') {
    reportProvider('chat', startedAt, 429, 'chat_ip_rate_limit')
    return sendProviderError(res, 429, 'chat_ip_rate_limit', 'Muitas solicitações de IA. Aguarde um instante.', nextChatIpReset(now).toUTCString())
  }
  if (budget === 'limited') {
    reportProvider('chat', startedAt, 429, 'chat_daily_limit')
    return sendProviderError(res, 429, 'chat_daily_limit', 'Limite diário da IA atingido', nextDailyReset(now, 'chat').toUTCString())
  }
  if (budget === 'unavailable') {
    reportProvider('chat', startedAt, 503, 'budget_unavailable')
    return sendProviderError(res, 503, 'budget_unavailable', 'IA temporariamente indisponível')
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
    return res.status(200).json(data)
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
