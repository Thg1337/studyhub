const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

function adminIds() {
  return (process.env.LOGIN_MONITOR_ADMIN_IDS || '').toLowerCase().split(',')
    .map((id) => id.trim()).filter((id) => UUID.test(id))
}

export function canMonitorLogins(userId) {
  return typeof userId === 'string' && UUID.test(userId) && adminIds().includes(userId.toLowerCase())
}

async function loginDb(path, body) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  const url = new URL(process.env.SUPABASE_URL)
  if (!key || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    throw new Error('Login database unavailable')
  }
  const headers = { apikey: key, 'Content-Type': 'application/json' }
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`
  if (path === 'studyhub_login_events') headers.Prefer = 'return=minimal'
  const response = await fetch(new URL(`/rest/v1/${path}`, url.origin), {
    method: 'POST', headers, body: JSON.stringify(body), redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(2500)
  })
  if (!response.ok) throw new Error('Login database unavailable')
  return response
}

export async function recordLogin(userId) {
  if (adminIds().length === 0) return
  if (typeof userId !== 'string' || !UUID.test(userId)) throw new Error('Invalid login account')
  await loginDb('studyhub_login_events', { user_id: userId })
}

export async function getLoginSummary() {
  const response = await loginDb('rpc/studyhub_login_summary', {})
  const data = await response.json()
  const { last24Hours, last7Days, uniqueAccounts7Days, recent } = data
  if (![last24Hours, last7Days, uniqueAccounts7Days].every((value) => Number.isSafeInteger(value) && value >= 0) ||
    !Array.isArray(recent) || recent.length > 20 ||
    recent.some((value) => typeof value !== 'string' || !Number.isFinite(Date.parse(value)))) {
    throw new Error('Invalid login summary')
  }
  return { last24Hours, last7Days, uniqueAccounts7Days, recent }
}
