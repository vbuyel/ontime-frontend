import type { Role } from '@/api/types.ts'

export type AppShell = 'client' | 'staff' | 'admin'

export type NavItem = {
  to: string
  label: string
  end?: boolean
  shell: AppShell
}

export const clientNav = [
  { to: '/visits', label: 'Визиты', shell: 'client' },
  { to: '/catalog', label: 'Каталог', end: true, shell: 'client' },
  { to: '/ai', label: 'AI Камера', end: true, shell: 'client' },
  { to: '/settings', label: 'Настройки', shell: 'client' },
] as const satisfies readonly NavItem[]

export const staffNav = [
  { to: '/work', label: 'Сегодня', end: true, shell: 'staff' },
  { to: '/clients', label: 'Клиенты', shell: 'staff' },
  { to: '/work/portfolio', label: 'Портфолио', shell: 'staff' },
  { to: '/settings', label: 'Настройки', shell: 'staff' },
] as const satisfies readonly NavItem[]

export const adminNav = [
  { to: '/manage', label: 'Обзор', end: true, shell: 'admin' },
  { to: '/manage/schedule', label: 'Расписание', shell: 'admin' },
  { to: '/clients', label: 'Клиенты', shell: 'admin' },
  { to: '/manage/services', label: 'Услуги', shell: 'admin' },
  { to: '/manage/team', label: 'Команда', shell: 'admin' },
] as const satisfies readonly NavItem[]

export const adminMoreNav = [
  { to: '/manage/analytics', label: 'Аналитика', shell: 'admin' },
  { to: '/manage/billing', label: 'Подписка и выплаты', shell: 'admin' },
  { to: '/settings', label: 'Настройки', shell: 'admin' },
] as const satisfies readonly NavItem[]

const billingAliases = ['/billing', '/billing/connect']

export function navItemIsActive(pathname: string, item: NavItem): boolean {
  if (item.to === '/manage/billing' && billingAliases.includes(pathname)) return true
  if (item.end) return pathname === item.to
  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

export type SideNavigation = {
  items: readonly NavItem[]
  moreItems?: readonly NavItem[]
  navLabel: string
  homeTo: string
}

/** Roles that work inside the side-navigation shell (customers get the client shell). */
export const SIDE_NAVIGATION: Partial<Record<Role, SideNavigation>> = {
  staff: { items: staffNav, navLabel: 'Разделы мастера', homeTo: '/work' },
  admin: { items: adminNav, moreItems: adminMoreNav, navLabel: 'Разделы организации', homeTo: '/manage' },
}
