import React from 'react'

/** Revela elementos marcados com `data-reveal` quando entram na viewport. */
export function useScrollReveal(key) {
  React.useLayoutEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll('[data-reveal]').forEach((node) => node.classList.add('is-revealed'))
      return undefined
    }
    const seen = new WeakSet()
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-revealed')
          entry.target.classList.remove('reveal-pending')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    )

    const observeNew = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((node) => {
        if (seen.has(node)) return
        seen.add(node)
        // Above-the-fold content must never flash invisible on navigation.
        if (node.getBoundingClientRect().top > window.innerHeight * 0.9) {
          node.classList.add('reveal-pending')
          observer.observe(node)
        } else {
          node.classList.add('is-revealed')
        }
      })
    }
    observeNew()
    if (typeof MutationObserver === 'undefined') return () => observer.disconnect()
    const mutations = new MutationObserver(observeNew)
    const root = document.getElementById('root')
    if (root) mutations.observe(root, { childList: true, subtree: true })
    return () => { observer.disconnect(); mutations.disconnect() }
  }, [key])
}
