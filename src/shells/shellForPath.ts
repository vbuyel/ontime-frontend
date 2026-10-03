import type { AppShell } from '@/shells/nav.ts'

export type ShellKind = 'guest' | AppShell

export function readShellHint(state: unknown): AppShell | null {
  if (typeof state !== 'object' || state === null || !('shell' in state)) return null
  const value = state.shell
  if (value === 'client' || value === 'staff' || value === 'admin') return value
  return null
}

export function shellForPath(pathname: string, state: unknown): ShellKind {
  if (pathname === '/settings' || pathname.startsWith('/settings/')) {
    const hint = readShellHint(state)
    if (pathname.startsWith('/settings/integrations')) {
      return hint === 'admin' || hint === 'staff' ? hint : 'staff'
    }
    return hint ?? 'client'
  }

  if (
    pathname === '/visits' ||
    pathname.startsWith('/visits/') ||
    pathname === '/book' ||
    pathname.startsWith('/book/') ||
    pathname === '/ai' ||
    pathname.startsWith('/ai/')
  ) {
    return 'client'
  }

  if (pathname === '/work' || pathname.startsWith('/work/')) return 'staff'
  if (
    pathname === '/manage' ||
    pathname.startsWith('/manage/') ||
    pathname === '/clients' ||
    pathname.startsWith('/clients/')
  ) {
    return 'admin'
  }

  return 'guest'
}

export function guestWidth(pathname: string): 'narrow' | 'wide' {
  return pathname.startsWith('/b/') ? 'wide' : 'narrow'
}
