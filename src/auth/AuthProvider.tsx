import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createContext, use } from 'react'
import {
  endAllSessions,
  endCurrentSession,
  getRestoreProblem,
  getUser,
  hasRefreshToken,
  omitNextReturn,
  restoreSession,
  retryRestore,
  signIn,
  subscribe,
} from '@/auth/session.ts'
import type { User } from '@/api/types.ts'

export type AuthStatus = 'loading' | 'offline' | 'anonymous' | 'authenticated'

type AuthContextValue = {
  status: AuthStatus
  user: User | null
  logoutPending: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  logoutAll: () => Promise<void>
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getUser())
  const [phase, setPhase] = useState<'loading' | 'ready' | 'offline'>(() =>
    hasRefreshToken() ? 'loading' : 'ready',
  )
  const [logoutPending, setLogoutPending] = useState(false)

  useEffect(() => subscribe(() => setUser(getUser())), [])

  useEffect(() => {
    if (!hasRefreshToken()) return
    let active = true
    restoreSession().then((next) => {
      if (!active) return
      setPhase(next ? 'ready' : getRestoreProblem() === 'offline' ? 'offline' : 'ready')
    })
    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const next = await signIn(email, password)
    setPhase('ready')
    return next
  }, [])

  const logout = useCallback(async () => {
    setLogoutPending(true)
    try {
      omitNextReturn()
      await endCurrentSession()
    } finally {
      setLogoutPending(false)
    }
  }, [])

  const logoutAll = useCallback(async () => {
    setLogoutPending(true)
    try {
      omitNextReturn()
      await endAllSessions()
    } finally {
      setLogoutPending(false)
    }
  }, [])

  const retry = useCallback(() => {
    setPhase('loading')
    retryRestore().then((next) => {
      setPhase(next ? 'ready' : getRestoreProblem() === 'offline' ? 'offline' : 'ready')
    })
  }, [])

  const status: AuthStatus =
    phase === 'loading' ? 'loading' : phase === 'offline' ? 'offline' : user ? 'authenticated' : 'anonymous'

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, logoutPending, login, logout, logoutAll, retry }),
    [status, user, logoutPending, login, logout, logoutAll, retry],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext)
  if (!value) throw new Error('AuthProvider is missing')
  return value
}
