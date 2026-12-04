const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const CUSTOMER = /^cus_[A-Za-z0-9]+$/
const PRICE = /^price_[A-Za-z0-9]+$/
const STRIPE_KEY = /^(?:sk|rk)_(?:test|live)_\w+$/
const LIVE_STRIPE_KEY = /^(?:sk|rk)_live_/
const TERMINAL_STATUSES = new Set(['canceled', 'incomplete_expired'])
let stripeClient

function configuredOrigin(value) {
  const url = new URL(value)
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:' && process.env.NODE_ENV !== 'production'))) {
    throw new Error('Invalid origin configuration')
  }
  return url.origin
}

export function billingOrigin() {
  return configuredOrigin(process.env.APP_ORIGIN)
}

export async function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!canUseStripeKey(key)) throw new Error('Stripe is unavailable')
  if (!stripeClient || stripeClient.key !== key) {
    const { default: Stripe } = await import('stripe')
    stripeClient = { key, instance: new Stripe(key, { maxNetworkRetries: 0, timeout: 6000 }) }
  }
  return stripeClient.instance
}

function canUseStripeKey(key) {
  return STRIPE_KEY.test(key || '') && (process.env.NODE_ENV === 'production' || !LIVE_STRIPE_KEY.test(key))
}

export function isBillingConfigured() {
  try {
    billingOrigin()
    stripePrice()
    return canUseStripeKey(process.env.STRIPE_SECRET_KEY)
  } catch {
    return false
  }
}

export function stripePrice() {
  const price = process.env.STRIPE_PRICE_ID
  if (!PRICE.test(price || '')) throw new Error('Stripe price is unavailable')
  return price
}

async function billingDb(path, { data, method = 'GET', query } = {}) {
  const url = new URL(`/rest/v1/${path}`, configuredOrigin(process.env.SUPABASE_URL))
  url.search = new URLSearchParams(query)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('Billing database is unavailable')
  const headers = { apikey: key }
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`
  if (data) headers['Content-Type'] = 'application/json'
  if (method === 'PATCH') headers.Prefer = 'return=representation'
  const response = await fetch(url, {
    method, headers, body: data ? JSON.stringify(data) : undefined,
    redirect: 'error', signal: AbortSignal.timeout(4500)
  })
  if (!response.ok) throw new Error('Billing database request failed')
  return response.json()
}

function rpc(name, data) {
  return billingDb(`rpc/${name}`, { method: 'POST', data })
}

function requireUserId(id) {
  if (typeof id !== 'string' || !UUID.test(id)) throw new Error('Invalid user ID')
}

export async function getUserPlan(userId) {
  requireUserId(userId)
  const [row] = await billingDb('studyhub_billing_accounts', {
    query: { user_id: `eq.${userId}`, select: 'premium_until,deleting' }
  })
  return !row?.deleting && Date.parse(row?.premium_until) > Date.now() ? 'premium' : 'free'
}

export function getBillingCustomer(userId) {
  requireUserId(userId)
  return billingDb('studyhub_billing_accounts', {
    query: { user_id: `eq.${userId}`, select: 'stripe_customer_id,deleting' }
  }).then(([row]) => row)
}

function updateBillingAccount(userId, data, filter) {
  return billingDb('studyhub_billing_accounts', {
    method: 'PATCH', data, query: { user_id: `eq.${userId}`, ...filter }
  })
}

function checkoutPatch(userId, account, data) {
  return updateBillingAccount(userId, data, { checkout_ref: `eq.${account.checkout_ref}`, deleting: 'eq.false' })
}

export async function stripeSubscriptions(stripe, customer) {
  if (!CUSTOMER.test(customer || '')) throw new Error('Invalid customer ID')
  const results = []
  const subscriptionList = stripe.subscriptions.list({ customer, limit: 50, expand: ['data.latest_invoice'] })
  for await (const subscription of subscriptionList) {
    if (!TERMINAL_STATUSES.has(subscription.status)) results.push(subscription)
  }
  return results
}

export function premiumExpiry(subscriptions, priceId, now = Date.now()) {
  let latest = 0
  for (const subscription of subscriptions) {
    if (subscription.status !== 'active' || subscription.latest_invoice?.status !== 'paid') continue
    for (const item of subscription.items?.data || []) {
      if (item.price?.id !== priceId) continue
      const period = item.current_period_end ?? subscription.current_period_end
      if (Number.isSafeInteger(period) && period * 1000 > now) latest = Math.max(latest, period)
    }
  }
  return latest ? new Date(latest * 1000).toISOString() : null
}

export async function createStripeCheckout(stripe, userId, origin, price) {
  requireUserId(userId)
  const account = await rpc('studyhub_reserve_checkout', { p_user_id: userId })
  if (!account) return null
  if (account.existing) {
    const session = await stripe.checkout.sessions.retrieve(account.checkout_session_id)
    return session.status === 'open' && session.customer === account.stripe_customer_id ? session.url : null
  }

  let customer = account.stripe_customer_id
  if (customer) {
    if ((await stripeSubscriptions(stripe, customer)).length) {
      await checkoutPatch(userId, account, { checkout_ref: null, checkout_expires_at: null, checkout_session_id: null })
      return null
    }
  } else {
    const created = await stripe.customers.create({}, { idempotencyKey: `studyhub-customer-${userId}` })
    customer = created.id
    if (!CUSTOMER.test(customer || '')) throw new Error('Invalid customer ID')
    const [saved] = await checkoutPatch(userId, account, { stripe_customer_id: customer })
    if (!saved) throw new Error('Checkout reservation was lost')
  }

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer,
    client_reference_id: userId,
    payment_method_types: ['card'],
    line_items: [{ price, quantity: 1 }],
    success_url: `${origin}/conta?pagamento=recebido`,
    cancel_url: `${origin}/conta?pagamento=cancelado`,
    expires_at: account.checkout_expires_at
  }, { idempotencyKey: `studyhub-checkout-${account.checkout_ref}` })
  const [saved] = await checkoutPatch(userId, account, { checkout_session_id: session.id })
  if (!saved) throw new Error('Checkout reservation was lost')
  return session.url
}

export async function assertBillingCanDelete(userId) {
  requireUserId(userId)
  const account = await rpc('studyhub_reserve_account_deletion', { p_user_id: userId })
  if (!account) throw Object.assign(new Error('Checkout pending'), { code: 'billing_active' })
  if (account.busy) throw Object.assign(new Error('Deletion pending'), { code: 'billing_deletion_pending' })
  if (!account.stripe_customer_id) return

  const stripe = await getStripe()
  if (!(await stripeSubscriptions(stripe, account.stripe_customer_id)).length) return
  await updateBillingAccount(userId, { deleting: false, deletion_ref: null, deletion_started_at: null }, {
    deletion_ref: `eq.${account.deletion_ref}`
  })
  throw Object.assign(new Error('Subscription still exists'), { code: 'billing_active' })
}

export async function reconcileStripeEvent(stripe, eventId, customer, priceId) {
  if (!CUSTOMER.test(customer || '')) return
  const [seen] = await billingDb('studyhub_stripe_events', { query: { id: `eq.${eventId}`, select: 'id' } })
  if (seen) return

  // Stripe delivers in arbitrary order. Read current state after taking a revision and retry on conflict.
  for (let attempt = 0; attempt < 3; attempt++) {
    const [row] = await billingDb('studyhub_billing_accounts', {
      query: { stripe_customer_id: `eq.${customer}`, select: 'revision' }
    })
    if (!row) return
    const subscriptions = await stripeSubscriptions(stripe, customer)
    const result = await rpc('studyhub_apply_stripe_event', {
      p_event_id: eventId, p_customer_id: customer, p_expected_revision: row.revision,
      p_premium_until: premiumExpiry(subscriptions, priceId)
    })
    if (result === 'applied' || result === 'duplicate' || result === 'unknown_customer') return
    if (result !== 'retry') throw new Error('Unexpected Stripe event result')
  }
  throw new Error('Stripe event retry required')
}

export function stripeHostedUrl(value, hostname) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.host !== hostname || url.username || url.password) {
    throw new Error('Unexpected Stripe redirect')
  }
  return url.href
}
