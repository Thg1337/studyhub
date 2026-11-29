import { serviceHttpError, serviceNetworkError, serviceResponseError } from './serviceErrors.js'

export function cleanAIResponse(text) {
  if (!text) return text
  return String(text)
    .replace(/\r\n?/g, '\n')
    .replace(/(?<!\\)\\\[\s*/g, () => '\n$$\n')
    .replace(/\s*\\\](?!\])/g, () => '\n$$\n')
    .replace(/(?<!\\)\\\(/g, '$')
    .replace(/(?<!\\)\\\)/g, '$')
    .replace(/\$\$([^\n]+?)\$\$/g, (_match, formula) => `\n\n$$\n${formula.trim()}\n$$\n\n`)
    .replace(/(?:\\(?:;|,|!|quad|qquad)\s*){2,}/g, ' ')
    .trim()
}

export async function askAI(messages, options = {}) {
  const systemParts = []
  const rest = []
  for (const m of Array.isArray(messages) ? messages : []) {
    if (m?.role === 'system') systemParts.push(String(m?.content ?? ''))
    else rest.push({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: String(m?.content ?? '') })
  }
  const system = systemParts.join('\n\n').slice(0, 4000)
  const initialMaxTokens = options.max_tokens || 1024
  const { signal, timeoutMs = 30000 } = options

  const doFetch = async (maxTokens) => {
    signal?.throwIfAborted()
    const timeout = AbortSignal.timeout(timeoutMs)
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout
    const response = await fetch('/api/chat', {
      method: 'POST',
      signal: requestSignal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: rest,
        system,
        max_tokens: maxTokens,
        temperature: options.temperature ?? 0.7,
        model: options.model
      })
    }).catch(() => {
      signal?.throwIfAborted()
      throw timeout.aborted ? serviceHttpError('IA', 504) : serviceNetworkError('IA')
    })
    if (!response.ok) {
      const error = await serviceResponseError('IA', response)
      signal?.throwIfAborted()
      throw error
    }
    const data = await response.json().catch(() => {
      signal?.throwIfAborted()
      throw serviceHttpError('IA', timeout.aborted ? 504 : 503)
    })
    signal?.throwIfAborted()
    const choice = data?.choices?.[0]
    if (choice?.finish_reason === 'length') {
      const error = new Error('A resposta foi interrompida antes de terminar. Tente novamente.')
      error.code = 'response_truncated'
      throw error
    }
    const text = choice?.message?.content?.trim()
    if (!text) throw new Error('A IA não retornou uma resposta.')
    return options.format === 'json' ? text : cleanAIResponse(text)
  }

  const fetchWithRetry = async (maxTokens) => {
    try {
      return await doFetch(maxTokens)
    } catch (err) {
      const transient = err?.code === 'network_error' || [500, 502, 503].includes(err?.status)
      if (!transient) throw err
      await new Promise((resolve) => setTimeout(resolve, 800))
      return doFetch(maxTokens)
    }
  }

  try {
    return await fetchWithRetry(initialMaxTokens)
  } catch (err) {
    if (err?.code !== 'response_truncated' || initialMaxTokens >= 3000) throw err
    return fetchWithRetry(Math.min(3000, Math.max(initialMaxTokens + 500, initialMaxTokens * 2)))
  }
}
