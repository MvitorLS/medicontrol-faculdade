import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/ApiClient'

/** Carrega dados assincronos com estados de loading/erro e recarga manual. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const latest = useRef(0) // descarta respostas de pedidos antigos

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(loader, deps)

  const reload = useCallback(async () => {
    const request = ++latest.current
    setLoading(true)
    setError(null)
    try {
      const result = await run()
      if (request === latest.current) setData(result)
    } catch (e) {
      if (request === latest.current) setError(e instanceof ApiError ? e.message : 'Não foi possível carregar os dados.')
    } finally {
      if (request === latest.current) setLoading(false)
    }
  }, [run])

  useEffect(() => { void reload() }, [reload])

  return { data, loading, error, reload, setData }
}
