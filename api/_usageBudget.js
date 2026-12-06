import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'

// Shared request budgets backed by Redis.
const RESERVE = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used >= tonumber(ARGV[1]) then return 0 end
if KEYS[2] then
  local recent = tonumber(redis.call('GET', KEYS[2]) or '0')
  if recent >= tonumber(ARGV[2]) then return 2 end
  redis.call('INCR', KEYS[2])
  redis.call('EXPIRE', KEYS[2], 120)
end
redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], (not KEYS[2] and tonumber(ARGV[2])) or 172800)
return 1
`

const CHAT_IP_DEFAULT_PER_MINUTE = 12
const MINUTE_MS = 60_000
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

export function nextChatIpReset(now) {
  return new Date((Math.floor(now.getTime() / MINUTE_MS) + 1) * MINUTE_MS)
}

function chatIpGroup(req, env) {
  const rawIp = env.VERCEL === '1' || env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview'
    ? req?.headers?.['x-vercel-forwarded-for']
    : req?.socket?.remoteAddress
  const address = typeof rawIp === 'string' ? rawIp.trim() : ''
  const version = isIP(address)
  if (!version || address.includes('%')) return null

  const ipv6 = version === 4 ? `::ffff:${address}` : address
  const normalized = new URL(`http://[${ipv6}]`).hostname.slice(1, -1)
  if (normalized.startsWith('::ffff:')) return normalized

  // Bucket IPv6 addresses by network prefix, including compressed addresses.
  const [left, right] = normalized.split('::')
  const first = left ? left.split(':') : []
  if (right === undefined) return first.slice(0, 4).join(':')
  const last = right ? right.split(':') : []
  const zeros = Array(8 - first.length - last.length).fill('0')
  return [...first, ...zeros, ...last].slice(0, 4).join(':')
}

export async function reserveChatRequest(env = process.env, now = new Date(), req) {
  const isProduction = (env.VERCEL_ENV || env.NODE_ENV) === 'production'
  const day = now.toISOString().slice(0, 10)
  const dailyLimit = env.CHAT_DAILY_REQUEST_LIMIT
  if (!isProduction && env.CHAT_IP_REQUESTS_PER_MINUTE === undefined) {
    return reserveRequest('chat', dailyLimit, day, env)
  }

  const perMinute = Number(env.CHAT_IP_REQUESTS_PER_MINUTE ?? CHAT_IP_DEFAULT_PER_MINUTE)
  const ipGroup = chatIpGroup(req, env)
  if (!dailyLimit || !ipGroup || !Number.isSafeInteger(perMinute) || perMinute < 1) return 'unavailable'
  return reserveRequest('chat', dailyLimit, day, env, {
    ipGroup,
    perMinute,
    window: Math.floor(now.getTime() / MINUTE_MS)
  })
}

export function reserveYouTubeRequest(env = process.env, now = new Date()) {
  return reserveRequest('youtube', env.YOUTUBE_DAILY_REQUEST_LIMIT, pacificDay.format(now), env)
}

function redisCredentials(env) {
  // The Vercel integration provides the KV_* names. Select a complete pair from one source.
  const explicitRedis = env.UPSTASH_REDIS_REST_URL !== undefined || env.UPSTASH_REDIS_REST_TOKEN !== undefined
  return explicitRedis
    ? { urlValue: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN }
    : { urlValue: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN }
}

export function reserveIpRequest(req, service, env = process.env, now = new Date()) {
  const limit = env[`${service.toUpperCase()}_IP_REQUEST_LIMIT`]
  if (!limit) return 'unconfigured'
  const group = chatIpGroup(req, env)
  const { token } = redisCredentials(env)
  if (!group || !token) return 'unavailable'
  const hash = createHmac('sha256', token).update(`studyhub:${service}:ip:${group}`).digest('hex')
  const minute = Math.floor(now.getTime() / MINUTE_MS)
  return reserveRequest(`${service}:ip:${hash}`, limit, minute, env, undefined, 120)
}

async function reserveRequest(service, configuredLimit, day, env, ipRate, ttl) {
  if (!configuredLimit) return 'unconfigured'
  const limit = Number(configuredLimit)
  const { urlValue, token } = redisCredentials(env)
  if (!Number.isSafeInteger(limit) || limit < 1 || !urlValue || !token) return 'unavailable'

  try {
    const url = new URL(urlValue)
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.upstash.io')) return 'unavailable'
    const scope = env.VERCEL_ENV || 'local'
    const dailyKey = `studyhub:${service}:${scope}:${day}`
    const keys = [dailyKey]
    const limits = [limit]
    if (ipRate) {
      const ipHash = createHmac('sha256', token)
        .update(`studyhub:chat:ip:${scope}:${ipRate.window}:${ipRate.ipGroup}`)
        .digest('hex')
      // Use the existing budget key as the hash tag so both keys share a Redis slot.
      keys.push(`{${dailyKey}}:ip:${ipRate.window}:${ipHash}`)
      limits.push(ipRate.perMinute)
    }
    if (ttl) limits.push(ttl)
    const response = await fetch(url.origin, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', RESERVE, keys.length, ...keys, ...limits]),
      redirect: 'error',
      signal: AbortSignal.timeout(2000)
    })
    if (!response.ok) return 'unavailable'
    const { result } = await response.json()
    if (ipRate && result === 2) return 'ip_limited'
    return result === 1 ? 'allowed' : result === 0 ? 'limited' : 'unavailable'
  } catch { return 'unavailable' }
}
