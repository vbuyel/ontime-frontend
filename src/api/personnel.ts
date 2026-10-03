import { patch, request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type {
  ImageContentType,
  Personnel,
  PersonnelCreateRequest,
  PersonnelPatch,
  PortfolioConfirmRequest,
  PortfolioItem,
  PortfolioPatch,
  PublicReview,
  ScheduleException,
  ScheduleExceptionRequest,
  UploadTarget,
  WorkingHours,
  WorkingHoursEntry,
} from '@/api/types.ts'

export type PersonnelListQuery = PageQuery & {
  organization_id?: string
}

export function createPersonnel(body: PersonnelCreateRequest, options?: RequestOptions): Promise<Personnel> {
  return request<Personnel>('POST', '/personnel', { ...options, body })
}

export function listPersonnel(
  query: PersonnelListQuery = {},
  options?: RequestOptions,
): Promise<Page<Personnel>> {
  return request<Page<Personnel>>('GET', '/personnel', {
    ...options,
    query: {
      organization_id: query.organization_id,
      cursor: query.cursor,
      limit: query.limit,
    },
  })
}

export function getPersonnel(id: string, options?: RequestOptions): Promise<Personnel> {
  return request<Personnel>('GET', `/personnel/${encodeURIComponent(id)}`, options)
}

export function updatePersonnel(
  id: string,
  changes: PersonnelPatch,
  options?: RequestOptions,
): Promise<Personnel | undefined> {
  return patch<Personnel>(`/personnel/${encodeURIComponent(id)}`, changes, options)
}

export function deletePersonnel(id: string, options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', `/personnel/${encodeURIComponent(id)}`, options)
}

export function replacePersonnelServices(
  personnelId: string,
  serviceIds: readonly string[],
  options?: RequestOptions,
): Promise<Personnel> {
  return request<Personnel>('PUT', `/personnel/${encodeURIComponent(personnelId)}/services`, {
    ...options,
    body: { service_ids: [...serviceIds] },
  })
}

export function removePersonnelService(
  personnelId: string,
  serviceId: string,
  options?: RequestOptions,
): Promise<void> {
  return request<void>(
    'DELETE',
    `/personnel/${encodeURIComponent(personnelId)}/services/${encodeURIComponent(serviceId)}`,
    options,
  )
}

export function listPersonnelReviews(
  personnelId: string,
  query: PageQuery = {},
  options?: RequestOptions,
): Promise<Page<PublicReview>> {
  return request<Page<PublicReview>>('GET', `/personnel/${encodeURIComponent(personnelId)}/reviews`, {
    ...options,
    query: { cursor: query.cursor, limit: query.limit },
  })
}

export function listWorkingHours(personnelId: string, options?: RequestOptions): Promise<WorkingHours[]> {
  return request<WorkingHours[]>('GET', `/personnel/${encodeURIComponent(personnelId)}/working-hours`, options)
}

export function replaceWorkingHours(
  personnelId: string,
  hours: readonly WorkingHoursEntry[],
  options?: RequestOptions,
): Promise<WorkingHours[]> {
  return request<WorkingHours[]>('PUT', `/personnel/${encodeURIComponent(personnelId)}/working-hours`, {
    ...options,
    body: { hours: [...hours] },
  })
}

export function deleteWorkingHours(
  personnelId: string,
  entryId: string,
  options?: RequestOptions,
): Promise<void> {
  return request<void>(
    'DELETE',
    `/personnel/${encodeURIComponent(personnelId)}/working-hours/${encodeURIComponent(entryId)}`,
    options,
  )
}

export function createScheduleException(
  personnelId: string,
  body: ScheduleExceptionRequest,
  options?: RequestOptions,
): Promise<ScheduleException> {
  return request<ScheduleException>('POST', `/personnel/${encodeURIComponent(personnelId)}/schedule-exceptions`, {
    ...options,
    body,
  })
}

export function listScheduleExceptions(
  personnelId: string,
  query: { from_day?: string; to_day?: string } = {},
  options?: RequestOptions,
): Promise<ScheduleException[]> {
  return request<ScheduleException[]>('GET', `/personnel/${encodeURIComponent(personnelId)}/schedule-exceptions`, {
    ...options,
    query,
  })
}

export function deleteScheduleException(
  personnelId: string,
  exceptionId: string,
  options?: RequestOptions,
): Promise<void> {
  return request<void>(
    'DELETE',
    `/personnel/${encodeURIComponent(personnelId)}/schedule-exceptions/${encodeURIComponent(exceptionId)}`,
    options,
  )
}

export function createPortfolioUploadUrl(
  personnelId: string,
  contentType: ImageContentType = 'image/jpeg',
  options?: RequestOptions,
): Promise<UploadTarget> {
  return request<UploadTarget>('POST', `/personnel/${encodeURIComponent(personnelId)}/portfolio/upload-url`, {
    ...options,
    body: { content_type: contentType },
  })
}

export function confirmPortfolioItem(
  personnelId: string,
  body: PortfolioConfirmRequest,
  options?: RequestOptions,
): Promise<PortfolioItem> {
  return request<PortfolioItem>('POST', `/personnel/${encodeURIComponent(personnelId)}/portfolio`, {
    ...options,
    body,
  })
}

export function listPortfolio(personnelId: string, options?: RequestOptions): Promise<PortfolioItem[]> {
  return request<PortfolioItem[]>('GET', `/personnel/${encodeURIComponent(personnelId)}/portfolio`, options)
}

export function updatePortfolioItem(
  personnelId: string,
  itemId: string,
  changes: PortfolioPatch,
  options?: RequestOptions,
): Promise<PortfolioItem | undefined> {
  return patch<PortfolioItem>(
    `/personnel/${encodeURIComponent(personnelId)}/portfolio/${encodeURIComponent(itemId)}`,
    changes,
    options,
  )
}

export function deletePortfolioItem(
  personnelId: string,
  itemId: string,
  options?: RequestOptions,
): Promise<void> {
  return request<void>(
    'DELETE',
    `/personnel/${encodeURIComponent(personnelId)}/portfolio/${encodeURIComponent(itemId)}`,
    options,
  )
}
