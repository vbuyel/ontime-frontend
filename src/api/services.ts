import { CrudResource } from '@/api/base/CrudResource.ts'
import type { PageQuery, Query } from '@/api/http.ts'
import type { Service, ServiceCreateRequest, ServicePatch } from '@/api/types.ts'

export type ServiceListQuery = PageQuery & {
  organization_id?: string
  active?: boolean
  q?: string
}

export class ServicesApi extends CrudResource<Service, ServiceCreateRequest, ServicePatch, ServiceListQuery> {
  protected readonly basePath = '/services'

  protected listQuery(query: ServiceListQuery): Query {
    return {
      organization_id: query.organization_id,
      active: query.active,
      q: query.q,
      cursor: query.cursor,
      limit: query.limit,
    }
  }
}

export const servicesApi = new ServicesApi()
