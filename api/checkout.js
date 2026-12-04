import { getAuthenticatedUser } from './_auth.js'
import { billingOrigin, createStripeCheckout, getStripe, stripeHostedUrl, stripePrice } from './_billing.js'

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Método não permitido.' })
  }
  try {
    const origin = billingOrigin()
    if (req.headers?.origin !== origin) return res.status(403).json({ error: 'Origem não permitida.' })
    const user = await getAuthenticatedUser(req)
    if (!user) return res.status(401).json({ error: 'Entre na sua conta para assinar.' })

    const price = stripePrice()
    const stripe = await getStripe()
    const url = await createStripeCheckout(stripe, user.id, origin, price)
    if (!url) return res.status(409).json({ error: 'Já existe uma assinatura ou um checkout em andamento. Confira sua conta.' })

    return res.status(200).json({ url: stripeHostedUrl(url, 'checkout.stripe.com') })
  } catch {
    return res.status(503).json({ error: 'Assinatura temporariamente indisponível.' })
  }
}
