import { useCallback, useEffect, useState } from 'react'

export function useRepoQuery<T>(fn: () => Promise<T>, deps: unknown[], options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true
  const [data, setData] = useState<T | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const refresh = useCallback(async () => {
    if (!enabled) {
      setLoading(false)
      return
    }
    try {
      const result = await fn()
      setData(result)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err : new Error(String(err)))
    } finally {
      setLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    setLoading(true)
    void refresh()
  }, [refresh])

  useEffect(() => {
    const handler = () => { void refresh() }
    window.addEventListener('utra:data-changed', handler)
    return () => window.removeEventListener('utra:data-changed', handler)
  }, [refresh])

  return { data, loading, error, refresh, setData }
}
