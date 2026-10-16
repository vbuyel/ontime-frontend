import { ApiResource } from '@/api/base/ApiResource.ts'
import type { Page, RequestOptions } from '@/api/http.ts'
import type {
  Invitation,
  InvitationRequest,
  Organization,
  OrganizationPatch,
  OrganizationSettingsPatch,
} from '@/api/types.ts'

/** Organizations are created by business registration (`AuthApi`), so this is not a `CrudResource`. */
export class OrganizationsApi extends ApiResource {
  protected readonly basePath = '/organizations'

  list(options?: RequestOptions): Promise<Page<Organization>> {
    return this.get<Page<Organization>>(this.path(), options)
  }

  updateMine(changes: OrganizationPatch, options?: RequestOptions): Promise<Organization | undefined> {
    return this.patch<Organization>(this.path('me'), changes, options)
  }

  getById(id: string, options?: RequestOptions): Promise<Organization> {
    return this.get<Organization>(this.path(id), options)
  }

  updateSettings(
    id: string,
    changes: OrganizationSettingsPatch,
    options?: RequestOptions,
  ): Promise<Organization | undefined> {
    return this.patch<Organization>(this.path(id, 'settings'), changes, options)
  }

  inviteStaff(organizationId: string, body: InvitationRequest, options?: RequestOptions): Promise<Invitation> {
    return this.post<Invitation>(this.path(organizationId, 'invitations'), body, options)
  }

  remove(id: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(id), options)
  }
}

export const organizationsApi = new OrganizationsApi()
