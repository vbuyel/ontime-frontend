import { patch, request } from '@/api/http.ts'
import type { Page, RequestOptions } from '@/api/http.ts'
import type {
  Invitation,
  InvitationRequest,
  Organization,
  OrganizationPatch,
  OrganizationSettingsPatch,
} from '@/api/types.ts'

export function listOrganizations(options?: RequestOptions): Promise<Page<Organization>> {
  return request<Page<Organization>>('GET', '/organizations', options)
}

export function updateMyOrganization(
  changes: OrganizationPatch,
  options?: RequestOptions,
): Promise<Organization | undefined> {
  return patch<Organization>('/organizations/me', changes, options)
}

export function getOrganization(id: string, options?: RequestOptions): Promise<Organization> {
  return request<Organization>('GET', `/organizations/${encodeURIComponent(id)}`, options)
}

export function updateOrganizationSettings(
  id: string,
  changes: OrganizationSettingsPatch,
  options?: RequestOptions,
): Promise<Organization | undefined> {
  return patch<Organization>(`/organizations/${encodeURIComponent(id)}/settings`, changes, options)
}

export function inviteStaff(
  organizationId: string,
  body: InvitationRequest,
  options?: RequestOptions,
): Promise<Invitation> {
  return request<Invitation>('POST', `/organizations/${encodeURIComponent(organizationId)}/invitations`, {
    ...options,
    body,
  })
}

export function deleteOrganization(id: string, options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', `/organizations/${encodeURIComponent(id)}`, options)
}
