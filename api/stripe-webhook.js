import { getStripe, reconcileStripeEvent, stripePrice } from './_billing.js'

const MAX_BODY_BYTES = 1024 * 1024
const EVENT_TYPES = new Set([
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed'
])

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function readRawBody(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES || !request.body) return null
  const reader = request.body.getReader()
  const chunks = []
  let bytes = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) return Buffer.concat(chunks, bytes)
    bytes += value.byteLength
    if (bytes > MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(Buffer.from(value))
  }
}

export async function POST(request) {
  const signature = request.headers.get('stripe-signature')
  if (!signature || signature.length > 2048) return reply({ error: 'Assinatura inválida.' }, 400)

  const secret = process.env.STRIPE_WEBHOOK_SECRET
  let stripe
  let price
  try {
    if (!secret?.startsWith('whsec_')) throw new Error('Webhook is unavailable')
    stripe = await getStripe()
    price = stripePrice()
  } catch {
    return reply({ error: 'Webhook temporariamente indisponível.' }, 503)
  }

  let event
  try {
    const raw = await readRawBody(request)
    if (!raw) return reply({ error: 'Corpo inválido ou acima do limite.' }, 413)
    event = stripe.webhooks.constructEvent(raw, signature, secret)
  } catch {
    return reply({ error: 'Assinatura inválida.' }, 400)
  }

  const live = /^(?:sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY)
  if (event.livemode !== live || !/^evt_[A-Za-z0-9]+$/.test(event.id || '')) {
    return reply({ error: 'Evento inválido.' }, 400)
  }
  if (!EVENT_TYPES.has(event.type)) return reply({ received: true })
  const customer = event.data?.object?.customer
  try {
    await reconcileStripeEvent(stripe, event.id, typeof customer === 'object' ? customer?.id : customer, price)
    return reply({ received: true })
  } catch {
    return reply({ error: 'Não foi possível processar o evento. Tente novamente.' }, 503)
  }
}
