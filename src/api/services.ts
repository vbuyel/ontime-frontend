import { patch, request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type { Service, ServiceCreateRequest, ServicePatch } from '@/api/types.ts'

export type ServiceListQuery = PageQuery & {
  organization_id?: string
  active?: boolean
  q?: string
}

export function createService(body: ServiceCreateRequest, options?: RequestOptions): Promise<Service> {
  return request<Service>('POST', '/services', { ...options, body })
}

export function listServices(query: ServiceListQuery = {}, options?: RequestOptions): Promise<Page<Service>> {
  return request<Page<Service>>('GET', '/services', {
    ...options,
    query: {
      organization_id: query.organization_id,
      active: query.active,
      q: query.q,
      cursor: query.cursor,
      limit: query.limit,
    },
  })
}

export function getService(id: string, options?: RequestOptions): Promise<Service> {
  return request<Service>('GET', `/services/${encodeURIComponent(id)}`, options)
}

export function updateService(
  id: string,
  changes: ServicePatch,
  options?: RequestOptions,
): Promise<Service | undefined> {
  return patch<Service>(`/services/${encodeURIComponent(id)}`, changes, options)
}

export function deleteService(id: string, options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', `/services/${encodeURIComponent(id)}`, options)
}
