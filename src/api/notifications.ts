import { ApiResource } from '@/api/base/ApiResource.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type {
  Notification,
  NotificationPreferences,
  NotificationPreferencesRequest,
  TelegramLink,
} from '@/api/types.ts'

export class NotificationsApi extends ApiResource {
  protected readonly basePath = '/notifications'

  list(query: PageQuery = {}, options?: RequestOptions): Promise<Page<Notification>> {
    return this.get<Page<Notification>>(this.path(), options, { cursor: query.cursor, limit: query.limit })
  }

  getPreferences(options?: RequestOptions): Promise<NotificationPreferences> {
    return this.get<NotificationPreferences>(this.path('preferences'), options)
  }

  updatePreferences(body: NotificationPreferencesRequest, options?: RequestOptions): Promise<NotificationPreferences> {
    return this.put<NotificationPreferences>(this.path('preferences'), body, options)
  }

  linkTelegram(options?: RequestOptions): Promise<TelegramLink> {
    return this.post<TelegramLink>(this.path('telegram', 'link'), undefined, options)
  }

  unlinkTelegram(options?: RequestOptions): Promise<void> {
    return this.delete(this.path('telegram', 'link'), options)
  }
}

export const notificationsApi = new NotificationsApi()
