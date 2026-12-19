// Valida URLs de imagem para evitar injeção de esquemas perigosos (javascript:, data:, etc.)
export function safeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value, window.location.origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (url.username || url.password) return null
    if (url.origin === 'https://thg1337.github.io') {
      // Match the canonical request path, never another repository on this host.
      const path = decodeURIComponent(url.pathname)
      if (!path.startsWith('/API-VESTIBULAR/assets/') || path.endsWith('/') ||
          /%(?:2f|5c|25|00)/i.test(url.pathname) || /[\\\u0000-\u001f\u007f]/.test(path) ||
          path.split('/').some((part) => part === '.' || part === '..')) return null
      return url.href
    }
    if (url.origin !== window.location.origin &&
        url.origin !== 'https://enem.dev' && url.origin !== 'https://i.ytimg.com') return null
    return url.href
  } catch {
    return null
  }
}
