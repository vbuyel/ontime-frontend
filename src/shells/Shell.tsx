import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import type { Role } from '@/api/types.ts'
import {
  accessForPath,
  destinationAfterCustomerRegister,
  destinationAfterLogin,
  homeForRole,
  readFromState,
  readReturnQuery,
} from '@/auth/access.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { loginRedirectPending, shouldOmitReturn } from '@/auth/session.ts'
import { ClientShell } from '@/shells/ClientShell.tsx'
import { GuestShell } from '@/shells/GuestShell.tsx'
import { SideShell } from '@/shells/SideShell.tsx'
import { SIDE_NAVIGATION } from '@/shells/nav.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

type AuthState = ReturnType<typeof useAuth>
type RouteLocation = ReturnType<typeof useLocation>

export function Shell() {
  const auth = useAuth()
  const location = useLocation()
  const access = accessForPath(location.pathname)
  if (auth.status === 'loading') return <SessionPending />
  if (auth.status === 'offline') return <SessionOffline onRetry={auth.retry} />
  if (access.kind === 'guest') return <GuestRoute auth={auth} location={location} />
  if (access.kind === 'public') return <PublicRoute auth={auth} location={location} />
  if (!auth.user) return <LoginRedirect location={location} />
  if (!access.roles.includes(auth.user.role)) {
    return <Navigate to={homeForRole(auth.user.role)} replace />
  }
  // Full-page camera: no navigation chrome around it.
  if (location.pathname === '/ai/camera') return <Outlet />
  return <SignedInShell auth={auth} />
}

/** Login / registration pages; a signed-in user is sent on to where they were going. */
function GuestRoute({ auth, location }: { auth: AuthState; location: RouteLocation }) {
  if (!auth.user) {
    return (
      <GuestShell>
        <Outlet />
      </GuestShell>
    )
  }
  const returnTo = readReturnQuery(location.search)
  const destination = returnTo
    ? destinationAfterCustomerRegister(auth.user.role, returnTo)
    : destinationAfterLogin(auth.user.role, readFromState(location.state))
  return <Navigate to={destination} replace />
}

function PublicRoute({ auth, location }: { auth: AuthState; location: RouteLocation }) {
  if (!auth.user && loginRedirectPending() && location.pathname !== '/login') {
    return <LoginRedirect location={location} />
  }
  if (isMarketingHome(location.pathname)) return <Outlet />
  if (can(auth.user?.role, 'shopAsClient') && isClientPublicPath(location.pathname)) {
    return <SignedInShell auth={auth} />
  }
  return (
    <GuestShell>
      <Outlet />
    </GuestShell>
  )
}

function SignedInShell({ auth }: { auth: AuthState }) {
  if (!auth.user) return null
  return (
    <RoleShell
      role={auth.user.role}
      email={auth.user.email}
      logoutPending={auth.logoutPending}
      onLogout={() => void auth.logout()}
    >
      <Outlet />
    </RoleShell>
  )
}

function normalized(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

function isMarketingHome(pathname: string): boolean {
  return normalized(pathname) === '/'
}

function isClientPublicPath(pathname: string): boolean {
  return normalized(pathname) === '/catalog'
}

function LoginRedirect({ location }: { location: { pathname: string; search: string; hash: string } }) {
  const from = shouldOmitReturn() ? null : `${location.pathname}${location.search}${location.hash}`
  return <Navigate to="/login" replace state={from ? { from } : null} />
}

type RoleShellProps = {
  role: Role
  email: string
  logoutPending: boolean
  onLogout: () => void
  children: ReactNode
}

function RoleShell({ role, email, logoutPending, onLogout, children }: RoleShellProps) {
  const navigation = SIDE_NAVIGATION[role]
  if (!navigation) {
    return (
      <ClientShell email={email} logoutPending={logoutPending} onLogout={onLogout}>
        {children}
      </ClientShell>
    )
  }
  return (
    <SideShell {...navigation} personName={email} logoutPending={logoutPending} onLogout={onLogout}>
      {children}
    </SideShell>
  )
}

function SessionPending() {
  return (
    <main className="session-pending" aria-busy="true">
      <p>Проверяем сессию</p>
      <Skeleton height={44} />
    </main>
  )
}

function SessionOffline({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="session-pending">
      <ErrorMessage>Нет соединения с сервером</ErrorMessage>
      <Button variant="primary" onClick={onRetry}>
        Повторить
      </Button>
    </main>
  )
}
