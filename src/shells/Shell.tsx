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
import { loginRedirectPending, shouldOmitReturn } from '@/auth/session.ts'
import { ClientShell } from '@/shells/ClientShell.tsx'
import { GuestShell } from '@/shells/GuestShell.tsx'
import { SideShell } from '@/shells/SideShell.tsx'
import { adminMoreNav, adminNav, staffNav } from '@/shells/nav.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

export function Shell() {
  const auth = useAuth()
  const location = useLocation()
  const access = accessForPath(location.pathname)

  if (auth.status === 'loading') return <SessionPending />
  if (auth.status === 'offline') return <SessionOffline onRetry={auth.retry} />

  if (access.kind === 'guest') {
    if (auth.user) {
      const returnTo = readReturnQuery(location.search)
      const destination = returnTo
        ? destinationAfterCustomerRegister(auth.user.role, returnTo)
        : destinationAfterLogin(auth.user.role, readFromState(location.state))
      return <Navigate to={destination} replace />
    }
    return (
      <GuestShell>
        <Outlet />
      </GuestShell>
    )
  }

  if (access.kind === 'public') {
    if (!auth.user && loginRedirectPending() && location.pathname !== '/login') {
      return <LoginRedirect location={location} />
    }
    if (isMarketingHome(location.pathname)) {
      return <Outlet />
    }
    if (auth.user?.role === 'customer' && isClientPublicPath(location.pathname)) {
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
    return (
      <GuestShell>
        <Outlet />
      </GuestShell>
    )
  }

  if (!auth.user) return <LoginRedirect location={location} />

  if (!access.roles.includes(auth.user.role)) {
    return <Navigate to={homeForRole(auth.user.role)} replace />
  }

  // The AI camera lives in its own popup window: no navigation chrome around it.
  if (location.pathname === '/ai/camera') return <Outlet />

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

function isMarketingHome(pathname: string): boolean {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return path === '/'
}

function isClientPublicPath(pathname: string): boolean {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return path === '/catalog'
}

function LoginRedirect({ location }: { location: { pathname: string; search: string; hash: string } }) {
  const from = shouldOmitReturn() ? null : `${location.pathname}${location.search}${location.hash}`
  return <Navigate to="/login" replace state={from ? { from } : null} />
}

function RoleShell({
  role,
  email,
  logoutPending,
  onLogout,
  children,
}: {
  role: Role
  email: string
  logoutPending: boolean
  onLogout: () => void
  children: ReactNode
}) {
  if (role === 'staff') {
    return (
      <SideShell
        items={staffNav}
        navLabel="Разделы мастера"
        homeTo="/work"
        personName={email}
        logoutPending={logoutPending}
        onLogout={onLogout}
      >
        {children}
      </SideShell>
    )
  }

  if (role === 'admin') {
    return (
      <SideShell
        items={adminNav}
        moreItems={adminMoreNav}
        navLabel="Разделы организации"
        homeTo="/manage"
        personName={email}
        logoutPending={logoutPending}
        onLogout={onLogout}
      >
        {children}
      </SideShell>
    )
  }

  return (
    <ClientShell email={email} logoutPending={logoutPending} onLogout={onLogout}>
      {children}
    </ClientShell>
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
