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

type Phase = 'loading' | 'ready' | 'offline'

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSessionUser()
  const { phase, setPhase, retry } = useRestorePhase()
  const { logoutPending, logout, logoutAll } = useLogout()
  const login = useCallback(
    async (email: string, password: string) => {
      const next = await signIn(email, password)
      setPhase('ready')
      return next
    },
    [setPhase],
  )
  const status: AuthStatus = phase !== 'ready' ? phase : user ? 'authenticated' : 'anonymous'
  const value = useMemo<AuthContextValue>(
    () => ({ status, user, logoutPending, login, logout, logoutAll, retry }),
    [status, user, logoutPending, login, logout, logoutAll, retry],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}

function useSessionUser(): User | null {
  const [user, setUser] = useState<User | null>(() => getUser())
  useEffect(() => subscribe(() => setUser(getUser())), [])
  return user
}

function phaseAfterRestore(next: User | null): Phase {
  return next || getRestoreProblem() !== 'offline' ? 'ready' : 'offline'
}

/** Restoring a stored session on start; `retry` after an outage. */
function useRestorePhase() {
  const [phase, setPhase] = useState<Phase>(() => (hasRefreshToken() ? 'loading' : 'ready'))
  useEffect(() => {
    if (!hasRefreshToken()) return
    let active = true
    restoreSession().then((next) => {
      if (active) setPhase(phaseAfterRestore(next))
    })
    return () => {
      active = false
    }
  }, [])
  const retry = useCallback(() => {
    setPhase('loading')
    retryRestore().then((next) => setPhase(phaseAfterRestore(next)))
  }, [])
  return { phase, setPhase, retry }
}

function useLogout() {
  const [logoutPending, setLogoutPending] = useState(false)
  const run = useCallback(async (end: () => Promise<void>) => {
    setLogoutPending(true)
    try {
      omitNextReturn()
      await end()
    } finally {
      setLogoutPending(false)
    }
  }, [])
  const logout = useCallback(() => run(endCurrentSession), [run])
  const logoutAll = useCallback(() => run(endAllSessions), [run])
  return { logoutPending, logout, logoutAll }
}

export function useAuth(): AuthContextValue {
  const value = use(AuthContext)
  if (!value) throw new Error('AuthProvider is missing')
  return value
}
