export function reportProvider(service, startedAt, status, outcome) {
  if (process.env.NODE_ENV !== 'production') return
  const entry = JSON.stringify({ type: 'studyhub.provider', service, status, outcome, durationMs: Date.now() - startedAt })
  if (status >= 500) console.warn(entry)
  else console.info(entry)
}

export function sendProviderError(res, status, code, error, retryAfter) {
  if (retryAfter && (/^\d{1,7}$/.test(retryAfter) || Number.isFinite(Date.parse(retryAfter)))) {
    res.setHeader('Retry-After', retryAfter)
  }
  return res.status(status).json({ code, error })
}
