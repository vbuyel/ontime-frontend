import { request } from '@/api/http.ts'
import { HttpTransport } from '@/api/base/HttpTransport.ts'
import type { HttpMethod, TransportOptions } from '@/api/base/HttpTransport.ts'

/** Production transport: `fetch` with auth refresh, request ids and API error parsing (`http.ts`). */
export class FetchTransport extends HttpTransport {
  send<T>(method: HttpMethod, path: string, options: TransportOptions = {}): Promise<T> {
    return request<T>(method, path, options)
  }
}

export const fetchTransport = new FetchTransport()
