import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getPageMetadata, notFoundPage, publicPages } from '../src/lib/pageMetadata.js'

const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'))
const fallbackIndex = config.routes.findIndex((route) => route.handle === 'filesystem')

test('rotas publicadas resolvem o HTML correspondente e caminhos desconhecidos têm status 404', () => {
  const routes = config.routes.slice(fallbackIndex + 1)
    .map((route) => ({ ...route, pattern: new RegExp(route.src, route.caseSensitive === false ? 'i' : '') }))
  for (const [path, page] of Object.entries(publicPages)) {
    for (const url of new Set([path, encodeURI(path), encodeURI(path.toUpperCase())])) {
      const route = routes.find((rule) => rule.pattern.test(url))
      assert.equal(url.replace(route.pattern, route.dest), `/${page.file}`, url)
      assert.equal(getPageMetadata(url), page)
    }
  }
  for (const url of ['/endereco-inexistente', '/quiz/Materia-inexistente']) {
    assert.equal(routes.find((route) => route.pattern.test(url)).status, 404)
    assert.equal(getPageMetadata(url), notFoundPage)
  }
})
