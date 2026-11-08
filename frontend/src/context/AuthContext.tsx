import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../services/ApiClient'
import { authApi } from '../services/endpoints'
import type { User } from '../types'

interface AuthValue {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(Boolean(api.token))

  const logout = useCallback(() => {
    api.token = null
    setUser(null)
  }, [])

  useEffect(() => {
    api.onUnauthorized = logout
    if (!api.token) return
    authApi.me()
      .then((r) => setUser(r.user))
      .catch(() => { api.token = null })
      .finally(() => setLoading(false))
  }, [logout])

  const login = useCallback(async (email: string, password: string) => {
    const r = await authApi.login(email, password)
    api.token = r.token
    setUser(r.user)
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const r = await authApi.register(name, email, password)
    api.token = r.token
    setUser(r.user)
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de AuthProvider')
  return ctx
}
