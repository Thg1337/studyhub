import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'

const RESERVE = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used >= tonumber(ARGV[1]) then return 0 end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], tonumber(ARGV[2]))
return 1
`

const PACIFIC = 'America/Los_Angeles'
const pacificDay = new Intl.DateTimeFormat('sv-SE', { timeZone: PACIFIC, year: 'numeric', month: '2-digit', day: '2-digit' })
const pacificHour = new Intl.DateTimeFormat('en-US', { timeZone: PACIFIC, hour: 'numeric', hourCycle: 'h23' })

export function nextDailyReset(now, service) {
  const day = service === 'youtube' ? pacificDay.format(now) : now.toISOString().slice(0, 10)
  const nextDate = new Date(`${day}T00:00:00.000Z`)
  nextDate.setUTCDate(nextDate.getUTCDate() + 1)
  if (service === 'youtube') {
    // 08:00 UTC is midnight or 01:00 in California, before its DST transition at 02:00.
    nextDate.setUTCHours(8)
    nextDate.setUTCHours(8 - Number(pacificHour.format(nextDate)))
  }
  return nextDate
}

export function reserveChatRequest(env = process.env, now = new Date()) {
  return reserveRequest('chat', env.CHAT_DAILY_REQUEST_LIMIT, now.toISOString().slice(0, 10), env)
}

export function reserveYouTubeRequest(env = process.env, now = new Date()) {
  return reserveRequest('youtube', env.YOUTUBE_DAILY_REQUEST_LIMIT, pacificDay.format(now), env)
}

export function reserveIpRequest(req, service, env = process.env, now = new Date()) {
  const limit = env[`${service.toUpperCase()}_IP_REQUEST_LIMIT`]
  const ip = env.VERCEL === '1' ? req.headers?.['x-vercel-forwarded-for'] : req.socket?.remoteAddress
  if (!limit) return 'unconfigured'
  if (typeof ip !== 'string' || !isIP(ip) || !env.UPSTASH_REDIS_REST_TOKEN) return 'unavailable'
  const key = createHmac('sha256', env.UPSTASH_REDIS_REST_TOKEN).update(ip).digest('hex')
  return reserveRequest(`${service}:ip:${key}`, limit, Math.floor(now.getTime() / 60000), env, 120)
}

export function reserveUserRequest(userId, env = process.env, now = new Date()) {
  return reserveRequest(`chat:user:minute:${userId}`, env.CHAT_USER_REQUEST_LIMIT, Math.floor(now.getTime() / 60000), env, 120)
}

export function reserveUserDailyRequest(userId, plan, env = process.env, now = new Date()) {
  const limit = plan === 'premium' ? env.CHAT_PLUS_DAILY_REQUEST_LIMIT : env.CHAT_FREE_DAILY_REQUEST_LIMIT
  return reserveRequest(`chat:user:daily:${userId}`, limit, now.toISOString().slice(0, 10), env)
}

async function reserveRequest(service, configuredLimit, day, env, ttl = 172800) {
  if (!configuredLimit) return 'unconfigured'
  const limit = Number(configuredLimit)
  if (!Number.isSafeInteger(limit) || limit < 1 || !env.UPSTASH_REDIS_REST_TOKEN) return 'unavailable'

  try {
    const url = new URL(env.UPSTASH_REDIS_REST_URL)
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.upstash.io')) return 'unavailable'
    const scope = env.VERCEL_ENV || 'local'
    const response = await fetch(url.origin, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', RESERVE, 1, `studyhub:${service}:${scope}:${day}`, limit, ttl]),
      redirect: 'error',
      signal: AbortSignal.timeout(2000)
    })
    if (!response.ok) return 'unavailable'
    const { result } = await response.json()
    return result === 1 ? 'allowed' : result === 0 ? 'limited' : 'unavailable'
  } catch { return 'unavailable' }
}
