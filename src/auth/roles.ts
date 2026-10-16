import type { Role } from '@/api/types.ts'

/**
 * What each role may do. Components ask `can(role, 'confirmVisits')` instead of
 * comparing role names, so a new role or a changed rule is one edit here.
 */
export type Permission =
  | 'shopAsClient'
  | 'workForBusiness'
  | 'manageOrganization'
  | 'actForOwnMasterOnly'
  | 'chooseMaster'
  | 'chooseClient'
  | 'changeVisits'
  | 'confirmVisits'
  | 'finishVisits'
  | 'reviewVisits'
  | 'moderateReviews'
  | 'useAiStudio'

const PERMISSIONS: Record<Permission, readonly Role[]> = {
  shopAsClient: ['customer'],
  workForBusiness: ['staff', 'admin'],
  manageOrganization: ['admin'],
  actForOwnMasterOnly: ['staff'],
  chooseMaster: ['customer', 'admin'],
  chooseClient: ['staff', 'admin'],
  changeVisits: ['customer', 'admin'],
  confirmVisits: ['admin'],
  finishVisits: ['staff', 'admin'],
  reviewVisits: ['customer'],
  moderateReviews: ['admin'],
  useAiStudio: ['customer'],
}

const HOME: Record<Role, string> = {
  admin: '/manage',
  staff: '/work',
  customer: '/visits',
}

export const ALL_ROLES: readonly Role[] = ['customer', 'staff', 'admin']

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return role != null && PERMISSIONS[permission].includes(role)
}

export function rolesWith(permission: Permission): readonly Role[] {
  return PERMISSIONS[permission]
}

export function homeForRole(role: Role): string {
  return HOME[role]
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ALL_ROLES as readonly string[]).includes(value)
}
