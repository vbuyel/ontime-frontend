import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { connectGoogle, disconnectGoogle, googleStatus } from '@/api/integrations.ts'
import { isApiError } from '@/api/http.ts'
import type { GoogleCalendarStatus, Role } from '@/api/types.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

type GoogleReturn = 'connected' | 'denied'

function readGoogleReturn(params: URLSearchParams): GoogleReturn | null {
  const value = params.get('google')
  if (value === 'connected' || value === 'denied') return value
  return null
}

const GOOGLE_CALENDAR_URL = 'https://calendar.google.com'

function readStatus(value: GoogleCalendarStatus): GoogleCalendarStatus | null {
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
  if (error.status === 409 && error.detail.trim() === 'Google Calendar is not configured') return 'Google сейчас не настроен'
  if (error.status === 429) return 'Слишком много попыток.'
  return error.detail || 'Запрос не выполнен'
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function statusText(role: Role, status: GoogleCalendarStatus): string {
  if (!status.connected) {
    return role === 'admin' ? 'Календарь организации не подключён.' : 'Свой календарь не подключён.'
  }
  if (status.scope === 'business') return 'Подключён календарь организации.'
  return 'Подключён свой календарь.'
}

export function CalendarPanel({ role }: { role: Extract<Role, 'admin' | 'staff'> }) {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [returnKind] = useState(() => readGoogleReturn(params))
  const clearedReturn = useRef(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [connectPending, setConnectPending] = useState(false)
  const [disconnectPending, setDisconnectPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const status = useQuery({
    queryKey: ['integrations', 'google'],
    retry: false,
    queryFn: ({ signal }) => googleStatus({ auth: true, signal }),
  })

  useEffect(() => {
    if (!returnKind || clearedReturn.current) return
    clearedReturn.current = true
    void queryClient.invalidateQueries({ queryKey: ['integrations', 'google'] })
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('google')
        return next
      },
      { replace: true },
    )
  }, [queryClient, returnKind, setParams])

  const view = status.data ? readStatus(status.data) : null
  const busy = connectPending || disconnectPending

  async function onConnect() {
    if (busy) return
    setConnectPending(true)
    setFailure(null)
    try {
      const response = await connectGoogle({ auth: true })
      if (!response || !isHttpUrl(response.url)) {
        setFailure('Не удалось открыть подключение Google')
        setConnectPending(false)
        return
      }
      window.location.assign(response.url)
    } catch (error) {
      setFailure(calendarFailure(error))
      setConnectPending(false)
    }
  }

  async function onDisconnect() {
    if (disconnectPending) return
    setDisconnectPending(true)
    setFailure(null)
    try {
      await disconnectGoogle({ auth: true })
    } catch (error) {
      setFailure(calendarFailure(error))
      setDisconnectPending(false)
      return
    }
    setConfirmDisconnect(false)
    setDisconnectPending(false)
    await queryClient.invalidateQueries({ queryKey: ['integrations', 'google'] })
  }

  return (
    <div className="settings__panel">
      <h2>{role === 'admin' ? 'Календарь организации' : 'Свой календарь'}</h2>
      {returnKind === 'connected' ? (
        <p className="settings__note" role="status">
          Возврат из Google. Статус календаря обновлён.
        </p>
      ) : null}
      {returnKind === 'denied' ? <ErrorMessage>Подключение Google не завершено.</ErrorMessage> : null}
      {failure && !confirmDisconnect ? <ErrorMessage>{failure}</ErrorMessage> : null}
      {status.isPending ? (
        <div className="settings__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={24} />
          <Skeleton width={180} height={44} />
        </div>
      ) : null}
      {status.isError ? (
        <div className="settings__list">
          <ErrorMessage>{errorText(status.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void status.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {!status.isPending && !status.isError && !view ? (
        <>
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
          <Button variant="normal" onClick={() => void status.refetch()}>
            Повторить
          </Button>
        </>
      ) : null}
      {view ? (
        <>
          <p className="settings__note" role="status">
            {statusText(role, view)}
          </p>
          <p className="settings__note">
            {role === 'admin'
              ? 'После подключения подтверждённые записи клиентов появятся в Google Календаре организации. Мастер увидит свои записи, если подключит свой календарь.'
              : 'После подключения ваши подтверждённые записи появятся в вашем Google Календаре. Админ видит все записи в календаре организации.'}
          </p>
          <div className="settings__actions">
            <a className="button button--normal" href={GOOGLE_CALENDAR_URL} target="_blank" rel="noreferrer">
              Открыть Google Календарь
            </a>
            {view.connected ? (
              <Button variant="danger" disabled={busy} onClick={() => setConfirmDisconnect(true)}>
                Отключить
              </Button>
            ) : (
              <Button variant="primary" disabled={busy} aria-busy={connectPending || undefined} onClick={() => void onConnect()}>
                {connectPending ? 'Открываем Google…' : 'Подключить Google'}
              </Button>
            )}
          </div>
        </>
      ) : null}
      {confirmDisconnect ? (
        <Dialog title="Отключить календарь" pending={disconnectPending} onClose={() => setConfirmDisconnect(false)}>
          <p className="settings__note">Календарь будет отключён. Занятое время из Google перестанет учитываться в слотах.</p>
          {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
          <div className="dialog__actions">
            <Button type="button" variant="quiet" disabled={disconnectPending} onClick={() => setConfirmDisconnect(false)}>
              Не отключать
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={disconnectPending}
              aria-busy={disconnectPending || undefined}
              onClick={() => void onDisconnect()}
            >
              {disconnectPending ? 'Отключаем…' : 'Отключить'}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}
