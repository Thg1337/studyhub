import test from 'node:test'
import assert from 'node:assert/strict'
import { safeImageUrl } from '../src/lib/safeUrl.js'

test('aceita somente assets canônicos da API Vestibular e preserva query e fragmento', (t) => {
  const previous = globalThis.window
  globalThis.window = { location: { origin: 'http://localhost:5173' } }
  t.after(() => { if (previous === undefined) delete globalThis.window; else globalThis.window = previous })
  const base = 'https://thg1337.github.io'
  const asset = `${base}/API-VESTIBULAR/assets/unicamp/figura.webp?v=2#recorte`
  assert.equal(safeImageUrl(asset), asset)
  assert.equal(safeImageUrl(`${base}/API-VESTIBULAR/assets/a/../figura.webp`), `${base}/API-VESTIBULAR/assets/figura.webp`)
  for (const value of [
    `${base}/API-VESTIBULAR/index.json`, `${base}/outro/assets/a.webp`,
    `${base}/API-VESTIBULAR/assets/../private.webp`, `${base}/API-VESTIBULAR/assets/%2e%2e/private.webp`,
    `${base}/API-VESTIBULAR/assets/%252e%252e/private.webp`, `${base}/API-VESTIBULAR/assets/a%2fb.webp`,
    `${base}/API-VESTIBULAR/assets/a%5cb.webp`, `${base}/API-VESTIBULAR/assets/a%00.webp`,
    `${base}/API-VESTIBULAR/assets/`, `${base}/api-vestibular/assets/a.webp`,
    'http://thg1337.github.io/API-VESTIBULAR/assets/a.webp',
    'https://thg1337.github.io.evil.test/API-VESTIBULAR/assets/a.webp',
    'https://thg1337.github.io@evil.test/API-VESTIBULAR/assets/a.webp',
    'https://someone@thg1337.github.io/API-VESTIBULAR/assets/a.webp',
    'javascript:alert(1)', 'data:image/png;base64,aaa',
  ]) assert.equal(safeImageUrl(value), null, value)
  assert.equal(safeImageUrl('/image.png'), 'http://localhost:5173/image.png')
  assert.equal(safeImageUrl('https://enem.dev/image.png'), 'https://enem.dev/image.png')
  assert.equal(safeImageUrl('https://i.ytimg.com/image.jpg'), 'https://i.ytimg.com/image.jpg')
})
