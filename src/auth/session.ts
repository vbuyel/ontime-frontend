import { isRole } from '@/auth/roles.ts'
import { authApi } from '@/api/auth.ts'
import { ApiError, isApiError, setAccessRefresh } from '@/api/http.ts'
import type { AccessRefreshResult } from '@/api/http.ts'
import type { User } from '@/api/types.ts'
import { queryClient } from '@/app/queryClient.ts'

const REFRESH_KEY = 'ontime.refresh'

const listeners = new Set<() => void>()

let accessToken: string | null = null
let user: User | null = null
let refreshFlight: Promise<AccessRefreshResult> | null = null
let refreshBlocked = false
let restoreFlight: Promise<User | null> | null = null
let restoreProblem: 'offline' | null = null
let redirectToLogin = false
let omitReturn = false

function readRefresh(): string | null {
  try {
    const value = localStorage.getItem(REFRESH_KEY)
    if (!value) return null
    const trimmed = value.trim()
    return trimmed === '' ? null : trimmed
  } catch {
    return null
  }
}

function writeRefresh(token: string | null) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token)
    else localStorage.removeItem(REFRESH_KEY)
  } catch {
    // Private mode can reject storage. The access token still lives in memory.
  }
}

function emit() {
  for (const listener of listeners) listener()
}

function asUser(value: User): User | null {
  if (!isRole(value.role) || !value.id || !value.email) return null
  return value
}

function hadCredentials(): boolean {
  return accessToken !== null || user !== null || readRefresh() !== null
}

let droppingCache = false

function dropCache() {
  if (droppingCache) return
  droppingCache = true
  try {
    queryClient.clear()
  } finally {
    droppingCache = false
  }
}

/** Drops both tokens. A stored refresh that just failed also asks the shell to open /login. */
function expire() {
  const had = hadCredentials()
  accessToken = null
  user = null
  writeRefresh(null)
  refreshBlocked = true
  dropCache()
  emit()
  if (had) redirectToLogin = true
}

function clearSession() {
  accessToken = null
  user = null
  writeRefresh(null)
  refreshBlocked = false
  redirectToLogin = false
  restoreFlight = null
  restoreProblem = null
  dropCache()
  emit()
}

async function runRefresh(current: string): Promise<AccessRefreshResult> {
  try {
    const pair = await authApi.refreshSession({ refresh_token: current })
    if (!pair.access_token || !pair.refresh_token) {
      expire()
      return { status: 'rejected' }
    }
    accessToken = pair.access_token
    writeRefresh(pair.refresh_token)
    refreshBlocked = false
    return { status: 'token', token: pair.access_token, refreshed: true }
  } catch (error) {
    if (!isApiError(error) || error.status === 0 || error.status === 429 || error.status >= 500) {
      return { status: 'offline' }
    }
    expire()
    return { status: 'rejected' }
  }
}

/**
 * One refresh in flight for the whole page.
 * A second call joins it, so a reused refresh token is never sent twice.
 */
function refresh(force: boolean): Promise<AccessRefreshResult> {
  if (refreshFlight) return refreshFlight
  if (refreshBlocked) return Promise.resolve({ status: 'rejected' })
  if (!force && accessToken) {
    return Promise.resolve({ status: 'token', token: accessToken, refreshed: false })
  }

  const current = readRefresh()
  if (!current) {
    if (force) expire()
    return Promise.resolve({ status: 'missing' })
  }

  if (force) accessToken = null
  refreshFlight = withRefreshLock(async () => {
    // Another window (the AI camera popup, a second tab) may have rotated the token while
    // this one waited for the lock: use the stored one, never a token already spent.
    const latest = readRefresh() ?? current
    return runRefresh(latest)
  }).finally(() => {
    refreshFlight = null
  })
  return refreshFlight
}

/**
 * Refresh tokens rotate and a reused one revokes every session. Windows of the same browser
 * share the stored token, so their refreshes are serialised across windows.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (!locks) return task()
  return locks.request('ontime.refresh', task)
}

async function doRestore(): Promise<User | null> {
  restoreProblem = null
  if (!readRefresh() && !accessToken) return null

  const outcome = await refresh(false)
  if (outcome.status === 'offline') {
    restoreProblem = 'offline'
    return null
  }
  if (outcome.status !== 'token') return null
  return loadRestoredUser(outcome.token)
}

/** `me` with a fresh access token; a rejected token ends the session, an outage does not. */
async function loadRestoredUser(token: string): Promise<User | null> {
  try {
    const next = asUser(await authApi.me({ token, auth: false }))
    if (!next) {
      expire()
      return null
    }
    user = next
    emit()
    return next
  } catch (error) {
    if (isApiError(error) && error.status === 401) expire()
    else restoreProblem = 'offline'
    return null
  }
}

export function hasRefreshToken(): boolean {
  return readRefresh() !== null
}

export function getUser(): User | null {
  return user
}

export function getRestoreProblem(): 'offline' | null {
  return restoreProblem
}

export function loginRedirectPending(): boolean {
  return redirectToLogin
}

export function acknowledgeLoginRedirect() {
  redirectToLogin = false
}

export function omitNextReturn() {
  omitReturn = true
}

export function shouldOmitReturn(): boolean {
  return omitReturn
}

export function allowReturn() {
  omitReturn = false
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function restoreSession(): Promise<User | null> {
  if (!restoreFlight) restoreFlight = doRestore()
  return restoreFlight
}

export function retryRestore(): Promise<User | null> {
  restoreFlight = null
  refreshBlocked = false
  return restoreSession()
}

function failedSignIn(): ApiError {
  return new ApiError({
    status: 401,
    detail: 'Не удалось войти',
    requestId: '',
    retryAfter: null,
    fields: {},
  })
}

export async function signIn(email: string, password: string): Promise<User> {
  const pair = await authApi.login({ email, password })
  if (!pair.access_token || !pair.refresh_token) throw failedSignIn()
  accessToken = pair.access_token
  writeRefresh(pair.refresh_token)
  refreshBlocked = false
  redirectToLogin = false
  try {
    return await loadSignedInUser(pair.access_token)
  } catch (error) {
    clearSession()
    throw error
  }
}

async function loadSignedInUser(token: string): Promise<User> {
  const next = asUser(await authApi.me({ token, auth: false }))
  if (!next) throw failedSignIn()
  user = next
  restoreFlight = Promise.resolve(next)
  emit()
  return next
}

export async function endCurrentSession(): Promise<void> {
  const refreshToken = readRefresh()
  refreshBlocked = true
  try {
    if (refreshToken) await authApi.logout(refreshToken)
  } finally {
    clearSession()
  }
}

export async function endAllSessions(): Promise<void> {
  try {
    await authApi.logoutAll()
  } finally {
    clearSession()
  }
}

/** Drops both tokens on this device and stays on the current page. */
export function forgetLocalSession() {
  clearSession()
}

setAccessRefresh({ refresh, expire })
