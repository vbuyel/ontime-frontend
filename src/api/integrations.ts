import { ApiResource } from '@/api/base/ApiResource.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type { CalendarEvent, GoogleCalendarStatus, UrlResponse } from '@/api/types.ts'

export class IntegrationsApi extends ApiResource {
  protected readonly basePath = '/integrations'

  listCalendarEvents(query: PageQuery = {}, options?: RequestOptions): Promise<Page<CalendarEvent>> {
    return this.get<Page<CalendarEvent>>(this.path('calendar-events'), options, {
      cursor: query.cursor,
      limit: query.limit,
    })
  }

  connectGoogle(options?: RequestOptions): Promise<UrlResponse> {
    return this.get<UrlResponse>(this.path('google', 'connect'), options)
  }

  googleStatus(options?: RequestOptions): Promise<GoogleCalendarStatus> {
    return this.get<GoogleCalendarStatus>(this.path('google', 'status'), options)
  }

  disconnectGoogle(options?: RequestOptions): Promise<void> {
    return this.delete(this.path('google'), options)
  }
}

export const integrationsApi = new IntegrationsApi()
