import { useCallback, useEffect, useRef, useState } from 'react'

export async function requestAccount(body, signal) {
  const response = await fetch('/api/auth', {
    cache: 'no-store',
    signal,
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || 'Não foi possível acessar sua conta agora.')
  return data
}

export function useAccountSession(onAccountPage) {
  const [session, setSession] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const pending = useRef(null)

  useEffect(() => {
    if (!onAccountPage) {
      setSession(null)
      setLoadFailed(false)
      return undefined
    }

    async function refresh() {
      pending.current?.abort()
      const controller = new AbortController()
      pending.current = controller
      try {
        const result = await requestAccount(undefined, controller.signal)
        if (controller.signal.aborted) return
        setSession(result)
        setLoadFailed(false)
      } catch {
        if (!controller.signal.aborted) setLoadFailed(true)
      } finally {
        if (pending.current === controller) pending.current = null
      }
    }

    void refresh()
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      pending.current?.abort()
    }
  }, [onAccountPage])

  const updateUser = useCallback((user) => {
    pending.current?.abort()
    setSession((current) => ({ ...current, available: true, user }))
    setLoadFailed(false)
  }, [])

  return { session, loadFailed, updateUser }
}
