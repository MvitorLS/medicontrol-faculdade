import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../services/ApiClient'

/** Carrega dados assincronos com estados de loading/erro e recarga manual. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await run())
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível carregar os dados.')
    } finally {
      setLoading(false)
    }
  }, [run])

  useEffect(() => { void reload() }, [reload])

  return { data, loading, error, reload, setData }
}
