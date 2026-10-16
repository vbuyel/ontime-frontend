import type { Query, RequestOptions } from '@/api/http.ts'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type TransportOptions = RequestOptions & { body?: unknown; query?: Query }

/**
 * Sends one HTTP request to the OnTime API.
 *
 * Resources depend on this abstraction, never on `fetch` directly, so a test or a
 * different client (e.g. a mock server) can be injected.
 */
export abstract class HttpTransport {
  abstract send<T>(method: HttpMethod, path: string, options?: TransportOptions): Promise<T>
}
