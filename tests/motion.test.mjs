import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' })
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'MutationObserver']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] })
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const listeners = new Set()
const preference = {
  matches: false,
  addEventListener: (_, listener) => listeners.add(listener),
  removeEventListener: (_, listener) => listeners.delete(listener),
}
window.matchMedia = () => preference
let intersection
let settings
globalThis.IntersectionObserver = class {
  constructor(callback, options) { intersection = callback; settings = options }
  observe() {}
  unobserve() {}
  disconnect() {}
}
dom.window.HTMLElement.prototype.getBoundingClientRect = () => ({ top: 2000, height: 20000 })
const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true, include: [] } })
const React = await import('react')
const { createRoot } = await import('react-dom/client')
const { useScrollReveal } = await server.ssrLoadModule('/src/lib/useScrollReveal.js')
const { useStudyMotion } = await server.ssrLoadModule('/src/lib/motion.js')
let motion
function Harness() {
  useScrollReveal('test')
  motion = useStudyMotion()
  return React.createElement('section', { 'data-reveal': '' }, 'Conteúdo longo')
}
after(async () => { await server.close(); dom.window.close() })

test('seções longas aparecem e mudar a preferência revela o conteúdo pendente imediatamente', async () => {
  const root = createRoot(document.getElementById('root'))
  await React.act(async () => root.render(React.createElement(Harness)))
  try {
    const section = document.querySelector('section')
    assert.ok(section.classList.contains('reveal-pending'))
    // A tall section can have a tiny intersection ratio even while visible.
    if (settings.threshold <= 0.01) {
      intersection([{ target: section, isIntersecting: true, intersectionRatio: 0.01 }])
    }
    assert.ok(section.classList.contains('is-revealed'))
    section.classList.remove('is-revealed')
    section.classList.add('reveal-pending')
    await React.act(async () => {
      preference.matches = true
      for (const listener of listeners) listener()
    })
    assert.equal(section.classList.contains('reveal-pending'), false)
    assert.ok(section.classList.contains('is-revealed'))
    assert.equal(motion.panel.initial, false)
    assert.equal(motion.panel.transition.duration, 0)
    assert.equal(motion.fade.exit.opacity, 1)
    assert.equal(motion.fade.exit.transition.duration, 0)
  } finally {
    await React.act(async () => root.unmount())
  }
  assert.equal(listeners.size, 0)
})
