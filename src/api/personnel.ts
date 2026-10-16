import { CrudResource } from '@/api/base/CrudResource.ts'
import type { Page, PageQuery, Query, RequestOptions } from '@/api/http.ts'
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

export class PersonnelApi extends CrudResource<Personnel, PersonnelCreateRequest, PersonnelPatch, PersonnelListQuery> {
  protected readonly basePath = '/personnel'

  protected listQuery(query: PersonnelListQuery): Query {
    return { organization_id: query.organization_id, cursor: query.cursor, limit: query.limit }
  }

  // --- offered services ---------------------------------------------------

  replaceServices(personnelId: string, serviceIds: readonly string[], options?: RequestOptions): Promise<Personnel> {
    return this.put<Personnel>(this.path(personnelId, 'services'), { service_ids: [...serviceIds] }, options)
  }

  removeService(personnelId: string, serviceId: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(personnelId, 'services', serviceId), options)
  }

  // --- reviews ------------------------------------------------------------

  listReviews(personnelId: string, query: PageQuery = {}, options?: RequestOptions): Promise<Page<PublicReview>> {
    return this.get<Page<PublicReview>>(this.path(personnelId, 'reviews'), options, {
      cursor: query.cursor,
      limit: query.limit,
    })
  }

  // --- working hours ------------------------------------------------------

  listWorkingHours(personnelId: string, options?: RequestOptions): Promise<WorkingHours[]> {
    return this.get<WorkingHours[]>(this.path(personnelId, 'working-hours'), options)
  }

  replaceWorkingHours(
    personnelId: string,
    hours: readonly WorkingHoursEntry[],
    options?: RequestOptions,
  ): Promise<WorkingHours[]> {
    return this.put<WorkingHours[]>(this.path(personnelId, 'working-hours'), { hours: [...hours] }, options)
  }

  deleteWorkingHours(personnelId: string, entryId: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(personnelId, 'working-hours', entryId), options)
  }

  // --- schedule exceptions ------------------------------------------------

  createScheduleException(
    personnelId: string,
    body: ScheduleExceptionRequest,
    options?: RequestOptions,
  ): Promise<ScheduleException> {
    return this.post<ScheduleException>(this.path(personnelId, 'schedule-exceptions'), body, options)
  }

  listScheduleExceptions(
    personnelId: string,
    query: { from_day?: string; to_day?: string } = {},
    options?: RequestOptions,
  ): Promise<ScheduleException[]> {
    return this.get<ScheduleException[]>(this.path(personnelId, 'schedule-exceptions'), options, query)
  }

  deleteScheduleException(personnelId: string, exceptionId: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(personnelId, 'schedule-exceptions', exceptionId), options)
  }

  // --- portfolio ----------------------------------------------------------

  createPortfolioUploadUrl(
    personnelId: string,
    contentType: ImageContentType = 'image/jpeg',
    options?: RequestOptions,
  ): Promise<UploadTarget> {
    const path = this.path(personnelId, 'portfolio', 'upload-url')
    return this.post<UploadTarget>(path, { content_type: contentType }, options)
  }

  confirmPortfolioItem(
    personnelId: string,
    body: PortfolioConfirmRequest,
    options?: RequestOptions,
  ): Promise<PortfolioItem> {
    return this.post<PortfolioItem>(this.path(personnelId, 'portfolio'), body, options)
  }

  listPortfolio(personnelId: string, options?: RequestOptions): Promise<PortfolioItem[]> {
    return this.get<PortfolioItem[]>(this.path(personnelId, 'portfolio'), options)
  }

  updatePortfolioItem(
    personnelId: string,
    itemId: string,
    changes: PortfolioPatch,
    options?: RequestOptions,
  ): Promise<PortfolioItem | undefined> {
    return this.patch<PortfolioItem>(this.path(personnelId, 'portfolio', itemId), changes, options)
  }

  deletePortfolioItem(personnelId: string, itemId: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(personnelId, 'portfolio', itemId), options)
  }
}

export const personnelApi = new PersonnelApi()
