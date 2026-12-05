import { Readable } from 'node:stream'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const routes = new Set(['auth', 'chat', 'youtube', 'checkout', 'billing-portal', 'stripe-webhook'])
const MAX_JSON_BYTES = 176_000

async function readJson(req) {
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > MAX_JSON_BYTES) {
      req.resume()
      throw new Error('request_too_large')
    }
    chunks.push(chunk)
  }
  return bytes ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : undefined
}

export function localApi() {
  return {
    name: 'studyhub-local-api',
    apply: 'serve',
    configureServer(server) {
      const port = server.config.server.port
      const base = `http://127.0.0.1:${port}`
      process.env.APP_ORIGIN ||= base
      server.middlewares.use(async (req, res, next) => {
        const { pathname } = new URL(req.url, base)
        if (!pathname.startsWith('/api/')) return next()
        res.status = (code) => { res.statusCode = code; return res }
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify(data))
        }
        res.setHeader('Cache-Control', 'no-store')
        const route = pathname.slice('/api/'.length)
        if (!routes.has(route)) return res.status(404).json({ error: 'Rota não encontrada' })
        // The Vite server is local. Never run its API middleware on a network binding.
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
          req.headers.host !== new URL(base).host) return res.status(403).json({ error: 'Acesso local apenas' })

        try {
          const file = pathToFileURL(resolve(server.config.root, 'api', `${route}.js`))
          const api = await import(file.href)
          if (route === 'stripe-webhook') {
            if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' })
            const response = await api.POST(new Request(`${base}${pathname}`, {
              method: 'POST', headers: req.headers, body: Readable.toWeb(req), duplex: 'half'
            }))
            res.writeHead(response.status, Object.fromEntries(response.headers))
            return res.end(Buffer.from(await response.arrayBuffer()))
          }
          if (req.method === 'POST' && /^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) {
            try {
              req.body = await readJson(req)
            } catch (error) {
              const tooLarge = error.message === 'request_too_large'
              return res.status(tooLarge ? 413 : 400).json({ error: 'Corpo inválido ou acima do limite' })
            }
          }
          if (route === 'auth') {
            return await api.default(req, res, {
              localSignupWithoutEmail: process.env.STUDYHUB_LOCAL_SIGNUP_WITHOUT_EMAIL === '1'
            })
          }
          await api.default(req, res)
        } catch {
          if (!res.headersSent) res.status(503).json({ error: 'Serviço temporariamente indisponível' })
          else res.end()
        }
      })
    }
  }
}
