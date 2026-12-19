import React from 'react'
import { useStudyReducedMotion } from './motion.js'

/** Revela elementos marcados com `data-reveal` quando entram na viewport. */
export function useScrollReveal(key) {
  const reduced = useStudyReducedMotion()
  React.useLayoutEffect(() => {
    const reveal = (node) => {
      node.classList.add('is-revealed')
      node.classList.remove('reveal-pending')
    }
    if (reduced || typeof IntersectionObserver === 'undefined') {
      const revealAll = () => document.querySelectorAll('[data-reveal]').forEach(reveal)
      revealAll()
      if (typeof MutationObserver === 'undefined') return undefined
      const mutations = new MutationObserver(revealAll)
      const root = document.getElementById('root')
      if (root) mutations.observe(root, { childList: true, subtree: true })
      return () => mutations.disconnect()
    }
    const seen = new WeakSet()
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          reveal(entry.target)
          observer.unobserve(entry.target)
        })
      },
      // Any visible part is enough, including sections taller than the viewport.
      { threshold: 0, rootMargin: '0px' }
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
          reveal(node)
        }
      })
    }
    observeNew()
    const disconnect = () => {
      observer.disconnect()
      document.querySelectorAll('.reveal-pending').forEach(reveal)
    }
    if (typeof MutationObserver === 'undefined') return disconnect
    const mutations = new MutationObserver(observeNew)
    const root = document.getElementById('root')
    if (root) mutations.observe(root, { childList: true, subtree: true })
    return () => { disconnect(); mutations.disconnect() }
  }, [key, reduced])
}
