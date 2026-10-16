import type { Query, RequestOptions } from '@/api/http.ts'
import { HttpTransport } from '@/api/base/HttpTransport.ts'
import type { HttpMethod } from '@/api/base/HttpTransport.ts'
import { fetchTransport } from '@/api/base/FetchTransport.ts'

/**
 * Root of every API client class (`BookingsApi`, `CustomersApi`, ...).
 *
 * A subclass declares its `basePath` and exposes typed endpoint methods built with the
 * protected helpers below; transport, URL encoding and PATCH semantics live here once.
 */
export abstract class ApiResource {
  protected abstract readonly basePath: string
  protected readonly http: HttpTransport

  constructor(http: HttpTransport = fetchTransport) {
    this.http = http
  }

  /** `basePath` followed by each segment, URL-encoded. */
  protected path(...segments: readonly string[]): string {
    return [this.basePath, ...segments.map((segment) => encodeURIComponent(segment))].join('/')
  }

  protected send<T>(method: HttpMethod, path: string, options: RequestOptions & { body?: unknown } = {}): Promise<T> {
    return this.http.send<T>(method, path, options)
  }

  protected get<T>(path: string, options?: RequestOptions, query?: Query): Promise<T> {
    return this.send<T>('GET', path, query === undefined ? options : { ...options, query })
  }

  protected post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return this.send<T>('POST', path, body === undefined ? options : { ...options, body })
  }

  protected put<T>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    return this.send<T>('PUT', path, { ...options, body })
  }

  protected delete(path: string, options?: RequestOptions & { body?: unknown }): Promise<void> {
    return this.send<void>('DELETE', path, options)
  }

  /** Sends only keys whose values are not `undefined`. An empty body is not sent. */
  protected patch<T>(path: string, changes: object, options?: RequestOptions): Promise<T | undefined> {
    const body: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(changes)) {
      if (value !== undefined) body[key] = value
    }
    if (Object.keys(body).length === 0) return Promise.resolve(undefined)
    return this.send<T>('PATCH', path, { ...options, body })
  }
}
