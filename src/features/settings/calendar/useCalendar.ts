import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { isApiError } from '@/api/http.ts'
import { integrationsApi } from '@/api/integrations.ts'
import type { GoogleCalendarStatus } from '@/api/types.ts'
import { useRedirect } from '@/ui/useRedirect.ts'

export type GoogleReturn = 'connected' | 'denied'

function readGoogleReturn(params: URLSearchParams): GoogleReturn | null {
  const value = params.get('google')
  if (value === 'connected' || value === 'denied') return value
  return null
}

export function readStatus(value: GoogleCalendarStatus): GoogleCalendarStatus | null {
  if (typeof value.connected !== 'boolean') return null
  if (value.scope !== 'business' && value.scope !== 'personal') return null
  return {
    configured: typeof value.configured === 'boolean' ? value.configured : undefined,
    connected: value.connected,
    scope: value.scope,
  }
}

function calendarFailure(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 409 && error.detail.trim() === 'Google Calendar is not configured') {
    return 'Google сейчас не настроен'
  }
  if (error.status === 429) return 'Слишком много попыток.'
  return error.detail || 'Запрос не выполнен'
}

/** Back from Google (`google=connected|denied`): reload the status once and clean the address. */
function useGoogleReturn(): GoogleReturn | null {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [returnKind] = useState(() => readGoogleReturn(params))
  const cleared = useRef(false)
  useEffect(() => {
    if (!returnKind || cleared.current) return
    cleared.current = true
    void queryClient.invalidateQueries({ queryKey: ['integrations', 'google'] })
    setParams((current) => withoutGoogle(current), { replace: true })
  }, [queryClient, returnKind, setParams])
  return returnKind
}

function withoutGoogle(current: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(current)
  next.delete('google')
  return next
}

function useReloadStatus() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['integrations', 'google'] })
}

function useConfirming() {
  const [confirming, setConfirming] = useState(false)
  return { confirming, setConfirming }
}

/** Disconnecting; the dialog closes and the status reloads on success. */
function useDisconnect() {
  const { confirming, setConfirming } = useConfirming()
  const reload = useReloadStatus()
  const [state, setState] = useState<{ pending: boolean; error: string | null }>({ pending: false, error: null })
  async function disconnect() {
    if (state.pending) return
    setState({ pending: true, error: null })
    try {
      await integrationsApi.disconnectGoogle({ auth: true })
      setConfirming(false)
      await reload()
      setState({ pending: false, error: null })
    } catch (failure) {
      setState({ pending: false, error: calendarFailure(failure) })
    }
  }
  return { confirming, setConfirming, ...state, disconnect }
}

export function useCalendar() {
  const status = useQuery({
    queryKey: ['integrations', 'google'],
    retry: false,
    queryFn: ({ signal }) => integrationsApi.googleStatus({ auth: true, signal }),
  })
  const connect = useRedirect({
    request: async () => (await integrationsApi.connectGoogle({ auth: true })) ?? { url: '' },
    describe: calendarFailure,
    badUrlText: 'Не удалось открыть подключение Google',
  })
  const disconnect = useDisconnect()
  const view = status.data ? readStatus(status.data) : null
  const busy = connect.pending || disconnect.pending
  return { status, view, returnKind: useGoogleReturn(), connect, disconnect, busy }
}

export type CalendarState = ReturnType<typeof useCalendar>
