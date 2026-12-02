import React from 'react'

/** Revela elementos marcados com `data-reveal` quando entram na viewport. */
export function useScrollReveal(key) {
  React.useLayoutEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll('[data-reveal]').forEach((node) => node.classList.add('is-revealed'))
      return undefined
    }

    document.documentElement.classList.add('reveal-enabled')

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-revealed')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    )

    const observeNew = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((node) => observer.observe(node))
    }
    observeNew()
    const mutations = new MutationObserver(observeNew)
    mutations.observe(document.getElementById('root'), { childList: true, subtree: true })
    return () => { observer.disconnect(); mutations.disconnect() }
  }, [key])
}
