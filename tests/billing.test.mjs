import test from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import { POST } from '../api/stripe-webhook.js'
import { createStripeCheckout, getUserPlan, premiumExpiry, reconcileStripeEvent } from '../api/_billing.js'

const userId = '2c7c7d60-612a-48ab-baf1-8f52475a1a5e'
const customer = 'cus_fixture'
const price = 'price_test'
const origin = 'https://study.example.com'

function billingEnv(t, config) {
  for (const [name, value] of Object.entries(config)) {
    const previous = process.env[name]
    process.env[name] = value
    t.after(() => {
      if (previous === undefined) delete process.env[name]
      else process.env[name] = previous
    })
  }
}

function activeSubscription({ status = 'active', payment = 'paid', itemPrice = price } = {}) {
  return {
    status,
    latest_invoice: { status: payment },
    items: { data: [{ price: { id: itemPrice }, current_period_end: Math.floor(Date.now() / 1000) + 3600 }] }
  }
}

test('apenas assinatura ativa, paga e do preço configurado concede acesso', () => {
  assert.equal(premiumExpiry([
    activeSubscription({ status: 'trialing' }),
    activeSubscription({ payment: 'open' }),
    activeSubscription({ itemPrice: 'price_other' })
  ], price), null)
  assert.ok(Date.parse(premiumExpiry([activeSubscription()], price)) > Date.now())
})

test('consulta do plano usa a conta verificada e recusa acesso expirado', async (t) => {
  billingEnv(t, { SUPABASE_URL: 'https://data.example.com', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_fixture' })
  const db = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url.origin, 'https://data.example.com')
    assert.equal(url.searchParams.get('user_id'), `eq.${userId}`)
    assert.equal(init.headers.apikey, 'sb_secret_fixture')
    assert.equal(init.headers.Authorization, undefined)
    return Response.json([{ premium_until: '2020-01-01T00:00:00Z', deleting: false }])
  })
  assert.equal(await getUserPlan(userId), 'free')
  assert.equal(db.mock.callCount(), 1)
})

test('checkout usa preço do servidor e registra cliente antes de criar sessão', async (t) => {
  billingEnv(t, { SUPABASE_URL: 'https://data.example.com', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_fixture' })
  const calls = []
  const expiration = Math.floor(Date.now() / 1000) + 2700
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.pathname.endsWith('/studyhub_reserve_checkout')) {
      assert.deepEqual(JSON.parse(init.body), { p_user_id: userId })
      calls.push('reserve')
      return Response.json({ checkout_ref: 'reservation', checkout_expires_at: expiration })
    }
    const data = JSON.parse(init.body)
    assert.equal(url.searchParams.get('checkout_ref'), 'eq.reservation')
    calls.push(data.stripe_customer_id ? 'bind' : 'store')
    return Response.json([data])
  })
  const stripe = {
    customers: { async create() { calls.push('customer'); return { id: customer } } },
    checkout: { sessions: { async create(data, options) {
      calls.push('session')
      assert.equal(data.customer, customer)
      assert.equal(data.mode, 'subscription')
      assert.deepEqual(data.line_items, [{ price, quantity: 1 }])
      assert.equal(data.expires_at, expiration)
      assert.equal(data.success_url, `${origin}/conta?pagamento=recebido`)
      assert.equal(options.idempotencyKey, 'studyhub-checkout-reservation')
      return { id: 'cs_test_fixture', url: 'https://checkout.stripe.com/c/pay/cs_test_fixture' }
    } } }
  }
  assert.equal(await createStripeCheckout(stripe, userId, origin, price), 'https://checkout.stripe.com/c/pay/cs_test_fixture')
  assert.deepEqual(calls, ['reserve', 'customer', 'bind', 'session', 'store'])
})

test('conflito de versão relê Stripe e aplica o estado atual, não o anterior', async (t) => {
  billingEnv(t, { SUPABASE_URL: 'https://data.example.com', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_fixture' })
  const writes = []
  let revision = 3
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.pathname.endsWith('/studyhub_stripe_events')) return Response.json([])
    if (url.pathname.endsWith('/studyhub_billing_accounts')) {
      assert.equal(url.searchParams.get('stripe_customer_id'), `eq.${customer}`)
      return Response.json([{ revision }])
    }
    writes.push(JSON.parse(init.body))
    return Response.json(revision++ === 3 ? 'retry' : 'applied')
  })
  const stripe = { subscriptions: { async *list() {
    if (revision === 3) yield activeSubscription()
  } } }
  await reconcileStripeEvent(stripe, 'evt_fixture', customer, price)
  assert.equal(writes.length, 2)
  assert.equal(writes[0].p_expected_revision, 3)
  assert.ok(Date.parse(writes[0].p_premium_until) > Date.now())
  assert.equal(writes[1].p_expected_revision, 4)
  assert.equal(writes[1].p_premium_until, null)
})

test('webhook recebe um evento de teste assinado usando os bytes originais', async (t) => {
  const key = 'sk_test_fixture'
  const secret = 'whsec_fixture'
  billingEnv(t, { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret, STRIPE_PRICE_ID: price })
  const stripe = new Stripe(key)
  const payload = '{ "id": "evt_fixture", "livemode": false, "type": "customer.created" }\n'
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret })
  const res = await POST(new Request('http://localhost/api/stripe-webhook', {
    method: 'POST', body: payload, headers: { 'stripe-signature': signature }
  }))
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { received: true })
})

test('webhook rejeita pedidos sem assinatura antes de consultar configurações e serviços', async () => {
  const res = await POST(new Request('http://localhost/api/stripe-webhook', {
    method: 'POST', body: '{}'
  }))
  assert.equal(res.status, 400)
  assert.deepEqual(await res.json(), { error: 'Assinatura inválida.' })
})
