import type { Role } from '@/api/types.ts'
import { ALL_ROLES, homeForRole, rolesWith } from '@/auth/roles.ts'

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

type RouteRule = {
  matches: (path: string) => boolean
  access: RouteAccess
}

function under(prefix: string): (path: string) => boolean {
  return (path) => path === prefix || path.startsWith(`${prefix}/`)
}

function exactly(...paths: string[]): (path: string) => boolean {
  return (path) => paths.includes(path)
}

function isPublicPage(path: string): boolean {
  return exactly('/', '/catalog', '/confirm-email')(path) || path.startsWith('/b/')
}

function only(...roles: Role[]): RouteAccess {
  return { kind: 'private', roles }
}

/** The first matching rule wins; anything unmatched is public. */
const ROUTE_RULES: readonly RouteRule[] = [
  { matches: (p) => isPublicPage(p), access: { kind: 'public' } },
  { matches: (p) => GUEST_PATHS.has(p), access: { kind: 'guest' } },
  { matches: under('/settings/integrations'), access: only(...rolesWith('workForBusiness')) },
  { matches: under('/settings'), access: only(...ALL_ROLES) },
  { matches: exactly('/visits'), access: only('customer') },
  { matches: (p) => /^\/visits\/[^/]+\/reschedule$/.test(p), access: only(...rolesWith('changeVisits')) },
  { matches: (p) => /^\/visits\/[^/]+$/.test(p), access: only(...ALL_ROLES) },
  { matches: under('/book'), access: only(...ALL_ROLES) },
  { matches: under('/ai'), access: only(...rolesWith('useAiStudio')) },
  { matches: under('/work'), access: only('staff') },
  { matches: under('/clients'), access: only(...rolesWith('workForBusiness')) },
  { matches: under('/manage'), access: only(...rolesWith('manageOrganization')) },
  { matches: exactly('/billing', '/billing/connect'), access: only(...rolesWith('manageOrganization')) },
]

function normalize(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1)
  return pathname
}

export function accessForPath(pathname: string): RouteAccess {
  const path = normalize(pathname)
  return ROUTE_RULES.find((rule) => rule.matches(path))?.access ?? { kind: 'public' }
}

export { homeForRole }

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
