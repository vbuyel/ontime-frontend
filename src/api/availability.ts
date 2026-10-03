import { request } from '@/api/http.ts'
import type { RequestOptions } from '@/api/http.ts'
import type { Slot } from '@/api/types.ts'

export function listSlots(
  query: { service_id: string; day: string },
  options?: RequestOptions,
): Promise<Slot[]> {
  return request<Slot[]>('GET', '/availability', {
    ...options,
    query: {
      service_id: query.service_id,
      day: query.day,
    },
  })
}
