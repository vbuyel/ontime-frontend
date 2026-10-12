import { request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type {
  Notification,
  NotificationPreferences,
  NotificationPreferencesRequest,
  TelegramLink,
} from '@/api/types.ts'

export function listNotifications(
  query: PageQuery = {},
  options?: RequestOptions,
): Promise<Page<Notification>> {
  return request<Page<Notification>>('GET', '/notifications', {
    ...options,
    query: { cursor: query.cursor, limit: query.limit },
  })
}

export function getNotificationPreferences(options?: RequestOptions): Promise<NotificationPreferences> {
  return request<NotificationPreferences>('GET', '/notifications/preferences', options)
}

export function updateNotificationPreferences(
  body: NotificationPreferencesRequest,
  options?: RequestOptions,
): Promise<NotificationPreferences> {
  return request<NotificationPreferences>('PUT', '/notifications/preferences', { ...options, body })
}

export function linkTelegram(options?: RequestOptions): Promise<TelegramLink> {
  return request<TelegramLink>('POST', '/notifications/telegram/link', options)
}

export function unlinkTelegram(options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', '/notifications/telegram/link', options)
}
