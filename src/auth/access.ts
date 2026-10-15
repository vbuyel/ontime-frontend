import type { Role } from '@/api/types.ts'

export type RouteAccess =
  | { kind: 'public' }
  | { kind: 'guest' }
  | { kind: 'private'; roles: readonly Role[] }

const GUEST_PATHS = new Set([
  '/login',
  '/register',
  '/register/individual',
  '/register/business',
  '/forgot-password',
  '/reset-password',
  '/accept-invitation',
])

function normalize(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1)
  return pathname
}

export function accessForPath(pathname: string): RouteAccess {
  const path = normalize(pathname)

  if (path === '/' || path === '/catalog' || path === '/confirm-email' || path.startsWith('/b/')) {
    return { kind: 'public' }
  }
  if (GUEST_PATHS.has(path)) return { kind: 'guest' }

  if (path === '/settings/integrations' || path.startsWith('/settings/integrations/')) {
    return { kind: 'private', roles: ['staff', 'admin'] }
  }
  if (path === '/settings' || path.startsWith('/settings/')) {
    return { kind: 'private', roles: ['customer', 'staff', 'admin'] }
  }

  if (path === '/visits') return { kind: 'private', roles: ['customer'] }
  if (/^\/visits\/[^/]+\/reschedule$/.test(path)) return { kind: 'private', roles: ['customer', 'admin'] }
  if (/^\/visits\/[^/]+$/.test(path)) return { kind: 'private', roles: ['customer', 'staff', 'admin'] }

  if (path === '/book' || path.startsWith('/book/')) {
    return { kind: 'private', roles: ['customer', 'staff', 'admin'] }
  }
  if (path === '/ai' || path.startsWith('/ai/')) return { kind: 'private', roles: ['customer'] }
  if (path === '/work' || path.startsWith('/work/')) return { kind: 'private', roles: ['staff'] }
  if (path === '/clients' || path.startsWith('/clients/')) return { kind: 'private', roles: ['staff', 'admin'] }
  if (path === '/manage' || path.startsWith('/manage/')) return { kind: 'private', roles: ['admin'] }
  if (path === '/billing' || path === '/billing/connect') return { kind: 'private', roles: ['admin'] }

  return { kind: 'public' }
}

export function homeForRole(role: Role): string {
  if (role === 'admin') return '/manage'
  if (role === 'staff') return '/work'
  return '/visits'
}

export function safeInternalPath(value: string): string | null {
  if (!value.startsWith('/') || value.startsWith('//')) return null
  if (value.includes('\\') || value.includes('://') || /[\u0000-\u001F]/.test(value)) return null
  return value
}

function pathnameOf(path: string): string {
  const end = path.search(/[?#]/)
  return end === -1 ? path : path.slice(0, end)
}

export function readFromState(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) return null
  const from = state.from
  return typeof from === 'string' ? safeInternalPath(from) : null
}

export function readReturnQuery(search: string): string | null {
  const value = new URLSearchParams(search).get('return')
  return value ? safeInternalPath(value) : null
}

/** Storefront the person came from, a protected address this role may open, or that role's home. */
export function destinationAfterLogin(role: Role, from: string | null): string {
  if (from) {
    const safe = safeInternalPath(from)
    if (safe) {
      const path = pathnameOf(safe)
      const access = accessForPath(path)
      if (access.kind === 'public' && (path.startsWith('/b/') || path === '/catalog')) return safe
      if (access.kind === 'private' && access.roles.includes(role)) return safe
    }
  }
  return homeForRole(role)
}

/** `return` after customer registration: a public path, or a private path this role may open. */
export function destinationAfterCustomerRegister(role: Role, returnTo: string | null): string {
  const home = homeForRole(role)
  if (!returnTo) return home
  const safe = safeInternalPath(returnTo)
  if (!safe) return home
  const access = accessForPath(pathnameOf(safe))
  if (access.kind === 'public') return safe
  if (access.kind === 'private' && access.roles.includes(role)) return safe
  return home
}
