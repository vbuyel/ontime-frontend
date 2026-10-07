export type QueryValue = string | number | boolean | null | undefined | readonly string[]

export type Query = Record<string, QueryValue>

export type RequestOptions = {
  token?: string | null
  /** Send the session access token. Refreshes once when it is missing, and once more after a 401. */
  auth?: boolean
  signal?: AbortSignal
  query?: Query
}

export type AccessRefreshResult =
  | { status: 'token'; token: string; refreshed: boolean }
  | { status: 'missing' | 'rejected' | 'offline' }

export type AccessRefresh = {
  refresh: (force: boolean) => Promise<AccessRefreshResult>
  expire: () => void
}

let accessRefresh: AccessRefresh | null = null

export function setAccessRefresh(next: AccessRefresh | null) {
  accessRefresh = next
}

export type Page<T> = {
  items: T[]
  next_cursor: string | null
  limit: number
}

export type PageQuery = {
  cursor?: string | null
  limit?: number
}

export type ApiFieldErrors = Readonly<Record<string, string>>

export class ApiError extends Error {
  readonly status: number
  readonly detail: string
  readonly requestId: string
  readonly retryAfter: number | null
  readonly fields: ApiFieldErrors

  constructor(init: {
    status: number
    detail: string
    requestId: string
    retryAfter: number | null
    fields: Record<string, string>
  }) {
    super(init.detail)
    this.name = 'ApiError'
    this.status = init.status
    this.detail = init.detail
    this.requestId = init.requestId
    this.retryAfter = init.retryAfter
    this.fields = Object.freeze({ ...init.fields })
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError
}

const LOCATION_ROOTS = new Set(['body', 'query', 'path', 'header', 'cookie'])

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readBaseUrl(): string {
  const value = import.meta.env.VITE_API_URL
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ApiError({
      status: 0,
      detail: 'Не задан адрес API',
      requestId: '',
      retryAfter: null,
      fields: {},
    })
  }
  return value.trim().replace(/\/$/, '')
}

function applyQuery(url: URL, query: Query | undefined): void {
  if (!query) return
  for (const [key, value] of Object.entries(query)) {
    if (value == null || value === '') continue
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== '') url.searchParams.append(key, item)
      }
      continue
    }
    url.searchParams.set(key, String(value))
  }
}

/** Absolute HTTP(S) base, or a same-origin path like `/api/v1` (Vite proxy / ngrok). */
function resolveApiUrl(base: string, suffix: string): URL {
  const joined = `${base}${suffix}`
  if (/^https?:\/\//i.test(base)) return new URL(joined)
  return new URL(joined, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000')
}

function buildUrl(path: string, query: Query | undefined): string {
  const suffix = path.startsWith('/') ? path : `/${path}`
  let url: URL
  try {
    url = resolveApiUrl(readBaseUrl(), suffix)
  } catch {
    throw new ApiError({
      status: 0,
      detail: 'Не задан адрес API',
      requestId: '',
      retryAfter: null,
      fields: {},
    })
  }
  applyQuery(url, query)
  return url.toString()
}

function fieldName(loc: unknown): string | null {
  if (!Array.isArray(loc) || loc.length === 0) return null
  const parts = loc.map((part) => String(part))
  const start = LOCATION_ROOTS.has(parts[0] ?? '') ? 1 : 0
  const name = parts.slice(start).join('.')
  return name === '' ? null : name
}

function parseDetail(detail: unknown): { detail: string; fields: Record<string, string> } {
  if (typeof detail === 'string' && detail.trim() !== '') {
    return { detail, fields: {} }
  }

  if (!Array.isArray(detail)) {
    return { detail: 'Запрос не выполнен', fields: {} }
  }

  const fields: Record<string, string> = {}
  const messages: string[] = []
  for (const item of detail) {
    if (typeof item === 'string') {
      if (item.trim() !== '') messages.push(item)
      continue
    }
    if (!isRecord(item) || typeof item.msg !== 'string' || item.msg.trim() === '') continue
    messages.push(item.msg)
    const field = fieldName(item.loc)
    if (field && fields[field] === undefined) fields[field] = item.msg
  }

  if (messages.length === 0) return { detail: 'Запрос не выполнен', fields }
  return { detail: messages.join('\n'), fields }
}

function readRetryAfter(status: number, header: string | null): number | null {
  if (status !== 429 || header == null || header.trim() === '') return null
  const trimmed = header.trim()
  if (/^\d+$/.test(trimmed)) return Number(trimmed)
  const at = Date.parse(trimmed)
  if (Number.isNaN(at)) return null
  return Math.max(0, Math.ceil((at - Date.now()) / 1000))
}

function definedBody(changes: object): Record<string, unknown> | null {
  const body: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(changes)) {
    if (value !== undefined) body[key] = value
  }
  return Object.keys(body).length === 0 ? null : body
}

async function readPayload(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text.trim() === '') return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

function fallbackDetail(payload: unknown): string {
  if (typeof payload !== 'string') return 'Запрос не выполнен'
  const text = payload.trim()
  if (text === '' || text.startsWith('<') || text.length > 500) return 'Запрос не выполнен'
  return text
}

function errorFromPayload(status: number, payload: unknown, retryAfterHeader: string | null, requestId: string): ApiError {
  const record = isRecord(payload) ? payload : null
  const parsed =
    record && 'detail' in record
      ? parseDetail(record.detail)
      : { detail: fallbackDetail(payload), fields: {} }
  return new ApiError({
    status,
    detail: parsed.detail,
    requestId,
    retryAfter: readRetryAfter(status, retryAfterHeader),
    fields: parsed.fields,
  })
}

type RequestBody = RequestOptions & { body?: unknown }

function localError(status: number, detail: string, requestId = ''): ApiError {
  return new ApiError({
    status,
    detail,
    requestId,
    retryAfter: null,
    fields: {},
  })
}

async function withAccess<T>(method: Method, path: string, options: RequestBody): Promise<T> {
  const bridge = accessRefresh
  if (!bridge) throw localError(401, 'Нужно войти')

  const first = await bridge.refresh(false)
  if (first.status === 'offline') throw localError(0, 'Нет соединения с сервером')
  if (first.status !== 'token') {
    bridge.expire()
    throw localError(401, 'Нужно войти')
  }

  try {
    return await send<T>(method, path, { ...options, auth: false, token: first.token })
  } catch (error) {
    if (!isApiError(error) || error.status !== 401) throw error
    if (first.refreshed) {
      bridge.expire()
      throw error
    }

    const second = await bridge.refresh(true)
    if (second.status === 'offline') throw localError(0, 'Нет соединения с сервером', error.requestId)
    if (second.status !== 'token') {
      bridge.expire()
      throw error
    }

    try {
      return await send<T>(method, path, { ...options, auth: false, token: second.token })
    } catch (retryError) {
      if (isApiError(retryError) && retryError.status === 401) bridge.expire()
      throw retryError
    }
  }
}

async function send<T>(method: Method, path: string, options: RequestBody): Promise<T> {
  const sentId = crypto.randomUUID()
  const headers = new Headers({
    Accept: 'application/json',
    'X-Request-ID': sentId,
  })
  const token = options.token?.trim()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let body: string | undefined
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(options.body)
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body,
      signal: options.signal,
    })
  } catch (error) {
    console.error(`API network ${method} ${path} X-Request-ID=${sentId}`, error)
    throw new ApiError({
      status: 0,
      detail: 'Нет соединения с сервером',
      requestId: sentId,
      retryAfter: null,
      fields: {},
    })
  }

  const requestId = response.headers.get('X-Request-ID')?.trim() || sentId
  const payload = await readPayload(response)
  if (!response.ok) {
    const apiError = errorFromPayload(response.status, payload, response.headers.get('Retry-After'), requestId)
    console.error(`API ${apiError.status} ${method} ${path} X-Request-ID=${apiError.requestId} ${apiError.detail}`)
    throw apiError
  }

  if (typeof payload === 'string') {
    console.error(`API ${response.status} ${method} ${path} X-Request-ID=${requestId} unexpected response`)
    throw new ApiError({
      status: response.status,
      detail: 'Сервер вернул непонятный ответ',
      requestId,
      retryAfter: null,
      fields: {},
    })
  }

  return payload as T
}

export async function request<T>(method: Method, path: string, options: RequestBody = {}): Promise<T> {
  if (options.auth) return withAccess<T>(method, path, options)
  return send<T>(method, path, options)
}

/** Sends only keys whose values are not `undefined`. An empty body is not sent. */
export async function patch<T>(path: string, changes: object, options?: RequestOptions): Promise<T | undefined> {
  const body = definedBody(changes)
  if (body == null) return undefined
  return request<T>('PATCH', path, { ...options, body })
}

/** Keys of `next` whose values differ from `current`. `undefined` means the key was not edited. */
export function changedFields<T extends object>(current: T, next: Partial<T>): Partial<T> {
  const changes: Partial<T> = {}
  for (const key of Object.keys(next) as (keyof T)[]) {
    const value = next[key]
    if (value === undefined) continue
    if (!Object.is(value, current[key])) changes[key] = value
  }
  return changes
}

/** Appends the next page. Already loaded items stay in place. */
export function appendPage<T>(loaded: Page<T>, next: Page<T>): Page<T> {
  return {
    items: [...loaded.items, ...next.items],
    next_cursor: next.next_cursor,
    limit: next.limit,
  }
}

/** Fetches the following page with `cursor` and appends it to `loaded`. */
export async function loadMore<T>(
  loaded: Page<T>,
  fetchPage: (cursor: string) => Promise<Page<T>>,
): Promise<Page<T>> {
  const cursor = loaded.next_cursor
  if (!cursor) return loaded
  return appendPage(loaded, await fetchPage(cursor))
}
