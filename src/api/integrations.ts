import { request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type { CalendarEvent, GoogleCalendarStatus, UrlResponse } from '@/api/types.ts'

export function listCalendarEvents(
  query: PageQuery = {},
  options?: RequestOptions,
): Promise<Page<CalendarEvent>> {
  return request<Page<CalendarEvent>>('GET', '/integrations/calendar-events', {
    ...options,
    query: { cursor: query.cursor, limit: query.limit },
  })
}

export function connectGoogle(options?: RequestOptions): Promise<UrlResponse> {
  return request<UrlResponse>('GET', '/integrations/google/connect', options)
}

export function googleStatus(options?: RequestOptions): Promise<GoogleCalendarStatus> {
  return request<GoogleCalendarStatus>('GET', '/integrations/google/status', options)
}

export function disconnectGoogle(options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', '/integrations/google', options)
}
