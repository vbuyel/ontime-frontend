import { ApiResource } from '@/api/base/ApiResource.ts'
import type { RequestOptions } from '@/api/http.ts'
import type { Slot } from '@/api/types.ts'

export class AvailabilityApi extends ApiResource {
  protected readonly basePath = '/availability'

  listSlots(query: { service_id: string; day: string }, options?: RequestOptions): Promise<Slot[]> {
    return this.get<Slot[]>(this.path(), options, { service_id: query.service_id, day: query.day })
  }
}

export const availabilityApi = new AvailabilityApi()
