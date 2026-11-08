export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = 'medicontrol.token'

/** Cliente HTTP (POO): centraliza token, JSON e tratamento de erros. */
export class ApiClient {
  private readonly baseUrl: string
  onUnauthorized: (() => void) | null = null

  constructor(baseUrl = '/api') {
    this.baseUrl = baseUrl
  }

  get token(): string | null {
    try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
  }

  set token(value: string | null) {
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value)
      else localStorage.removeItem(TOKEN_KEY)
    } catch { /* storage indisponivel */ }
  }

  async request<T>(path: string, init: RequestInit & { json?: unknown; query?: Record<string, string | number | undefined> } = {}): Promise<T> {
    const { json, query, ...rest } = init
    const headers = new Headers(rest.headers)
    if (this.token) headers.set('Authorization', `Bearer ${this.token}`)
    if (json !== undefined) {
      headers.set('Content-Type', 'application/json')
      rest.body = JSON.stringify(json)
    }
    const qs = query
      ? '?' + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString()
      : ''

    let res: Response
    try {
      res = await fetch(`${this.baseUrl}${path}${qs}`, { ...rest, headers })
    } catch {
      throw new ApiError(0, 'Sem conexão com o servidor. Tente novamente.')
    }

    if (res.status === 204) return undefined as T
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (res.status === 401 && this.token) this.onUnauthorized?.()
      throw new ApiError(res.status, data?.error ?? 'Erro inesperado.')
    }
    return data as T
  }

  get<T>(path: string, query?: Record<string, string | number | undefined>) {
    return this.request<T>(path, { query })
  }
  post<T>(path: string, json?: unknown) {
    return this.request<T>(path, { method: 'POST', json: json ?? {} })
  }
  put<T>(path: string, json: unknown) {
    return this.request<T>(path, { method: 'PUT', json })
  }
  delete(path: string) {
    return this.request<void>(path, { method: 'DELETE' })
  }
  upload<T>(path: string, file: File) {
    const form = new FormData()
    form.append('file', file)
    return this.request<T>(path, { method: 'POST', body: form })
  }
}

export const api = new ApiClient()
