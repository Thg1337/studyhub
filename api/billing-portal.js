import { getAuthenticatedUser } from './_auth.js'
import { billingOrigin, getBillingCustomer, getStripe, stripeHostedUrl } from './_billing.js'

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
    if (!user) return res.status(401).json({ error: 'Entre na sua conta para gerenciar a assinatura.' })

    const account = await getBillingCustomer(user.id)
    if (!account?.stripe_customer_id || account.deleting) return res.status(409).json({ error: 'Nenhuma assinatura disponível para gerenciar.' })

    const stripe = await getStripe()
    const session = await stripe.billingPortal.sessions.create({
      customer: account.stripe_customer_id,
      return_url: `${origin}/conta`
    })
    return res.status(200).json({ url: stripeHostedUrl(session.url, 'billing.stripe.com') })
  } catch {
    return res.status(503).json({ error: 'Portal da assinatura temporariamente indisponível.' })
  }
}
