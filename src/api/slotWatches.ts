import { ApiResource } from '@/api/base/ApiResource.ts'
import type { RequestOptions } from '@/api/http.ts'
import type { SlotWatch, SlotWatchCreateRequest } from '@/api/types.ts'

/** A client's wishes for busy times; they are told by Telegram and e-mail when one frees up. */
export class SlotWatchesApi extends ApiResource {
  protected readonly basePath = '/slot-watches'

  create(body: SlotWatchCreateRequest, options?: RequestOptions): Promise<SlotWatch> {
    return this.post<SlotWatch>(this.path(), body, { auth: true, ...options })
  }

  list(options?: RequestOptions): Promise<SlotWatch[]> {
    return this.get<SlotWatch[]>(this.path(), { auth: true, ...options })
  }

  cancel(id: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(id), { auth: true, ...options })
  }
}

export const slotWatchesApi = new SlotWatchesApi()
