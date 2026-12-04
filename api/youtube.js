import { createOriginChecker } from './_origin.js'
import { reportProvider, sendProviderError } from './_provider.js'
import { nextDailyReset, reserveIpRequest, reserveYouTubeRequest } from './_usageBudget.js'

const isAllowedOrigin = createOriginChecker()
const UPSTREAM_TIMEOUT_MS = 15000
const SEARCH_TTL_MS = 5 * 60 * 1000
const STALE_TTL_MS = 60 * 60 * 1000
const searchCache = new Map()
const inFlight = new Map()
const dailyQuotaReasons = ['quotaExceeded', 'dailyLimitExceeded']
const shortQuotaReasons = ['rateLimitExceeded', 'userRateLimitExceeded']

async function loadVideoSearch(q, maxResults, apiKey) {
  const now = new Date()
  const reset = nextDailyReset(now, 'youtube').toUTCString()
  const quotaError = { status: 429, code: 'youtube_daily_limit', message: 'Limite diário de busca de vídeos atingido', retryAfter: reset }
  const budget = await reserveYouTubeRequest(process.env, now)
  if (budget === 'limited') return quotaError
  if (budget === 'unavailable' || process.env.NODE_ENV === 'production' && budget === 'unconfigured') return { status: 503, code: 'budget_unavailable', message: 'Busca de vídeos temporariamente indisponível' }

  const signal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
  try {
    const params = new URLSearchParams({ part: 'snippet', q, type: 'video', maxResults })
    const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
      signal, headers: { 'X-Goog-Api-Key': apiKey }, redirect: 'error'
    })
    const data = await response.json()
    if (response.status === 403 || response.status === 429) {
      const reasons = Array.isArray(data?.error?.errors) ? data.error.errors.map((item) => item?.reason) : []
      if (reasons.some((reason) => dailyQuotaReasons.includes(reason))) return quotaError
      if (response.status === 429 || reasons.some((reason) => shortQuotaReasons.includes(reason))) {
        return { status: 429, code: 'youtube_provider_rate_limit', message: 'Limite de busca de vídeos atingido', retryAfter: response.headers?.get?.('Retry-After') }
      }
    }
    if (response.ok && Array.isArray(data?.items)) return { status: 200, data }
  } catch {
    if (signal.aborted) return { status: 504, code: 'provider_timeout', message: 'Tempo esgotado ao buscar vídeos' }
  }
  return { status: 502, code: 'provider_error', message: 'Falha no provedor de vídeo' }
}

export default async function handler(req, res) {
  if (!isAllowedOrigin(req)) return res.status(403).json({ error: 'Origem não permitida' })
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type'] || '')) {
    return res.status(415).json({ error: 'Use application/json' })
  }

  const apiKey = process.env.YOUTUBE_API_KEY
  if (!apiKey) return res.status(503).json({ error: 'Busca de vídeos temporariamente indisponível' })

  const { q: topic, maxResults = 6 } = req.body || {}
  if (typeof topic !== 'string' || !topic.trim() || topic.length > 200 ||
    !Number.isInteger(maxResults) || maxResults < 1 || maxResults > 12) {
    return res.status(400).json({ error: 'Busca inválida' })
  }
  const q = topic.trim()

  const startedAt = Date.now()
  const rate = await reserveIpRequest(req, 'youtube', process.env, new Date(startedAt))
  if (rate === 'limited') return sendProviderError(res, 429, 'youtube_rate_limit', 'Aguarde para buscar mais vídeos', '60')
  if (rate === 'unavailable' || (process.env.NODE_ENV === 'production' && rate === 'unconfigured')) {
    return sendProviderError(res, 503, 'budget_unavailable', 'Busca de vídeos temporariamente indisponível')
  }
  const cacheKey = JSON.stringify([q.toLocaleLowerCase('pt-BR'), maxResults])
  const cached = searchCache.get(cacheKey)
  if (cached?.freshUntil > startedAt) {
    reportProvider('youtube', startedAt, 200, 'cache')
    res.setHeader('Cache-Control', `private, max-age=${Math.floor((cached.freshUntil - startedAt) / 1000)}`)
    return res.status(200).json(cached.data)
  }

  if (!inFlight.has(cacheKey)) {
    const job = loadVideoSearch(q, maxResults, apiKey).then((result) => {
      if (result.status === 200) {
        const now = Date.now()
        searchCache.delete(cacheKey)
        if (searchCache.size >= 100) searchCache.delete(searchCache.keys().next().value)
        searchCache.set(cacheKey, { data: result.data, freshUntil: now + SEARCH_TTL_MS, staleUntil: now + STALE_TTL_MS })
      }
      return result
    }).finally(() => inFlight.delete(cacheKey))
    inFlight.set(cacheKey, job)
  }
  const result = await inFlight.get(cacheKey)
  reportProvider('youtube', startedAt, result.status, result.code || 'ok')
  if (result.status === 200) {
    res.setHeader('Cache-Control', `private, max-age=${SEARCH_TTL_MS / 1000}`)
    return res.status(200).json(result.data)
  }
  if (cached?.staleUntil > Date.now()) {
    const now = Date.now()
    const nextAttempt = Math.min(cached.staleUntil, now + 60 * 1000)
    searchCache.set(cacheKey, { ...cached, freshUntil: nextAttempt })
    res.setHeader('Cache-Control', `private, max-age=${Math.floor((nextAttempt - now) / 1000)}`)
    return res.status(200).json(cached.data)
  }
  return sendProviderError(res, result.status, result.code, result.message, result.retryAfter)
}
