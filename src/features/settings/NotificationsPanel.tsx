import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  getNotificationPreferences,
  linkTelegram,
  unlinkTelegram,
  updateNotificationPreferences,
} from '@/api/notifications.ts'
import { isApiError } from '@/api/http.ts'
import type { NotificationPreferences, Role, TelegramLink } from '@/api/types.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Switch } from '@/ui/Switch.tsx'

const QUERY_KEY = ['notification-preferences']
const POLL_MS = 3000

/** The link comes from the server, but only ever points at Telegram. */
function isTelegramLink(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname === 't.me'
  } catch {
    return false
  }
}

function telegramFailure(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 409) return 'Telegram сейчас не настроен'
  if (error.status === 429) return 'Слишком много попыток.'
  return error.detail || 'Запрос не выполнен'
}

const emailNote: Record<Role, string> = {
  customer: 'Письма о ваших записях можно включить или выключить.',
  staff: 'Письма о ваших записях и записях к вам можно включить или выключить.',
  admin: 'Письма о записях в организации можно включить или выключить.',
}

export function NotificationsPanel({ role }: { role: Role }) {
  const queryClient = useQueryClient()
  // While the user is in Telegram confirming the link, look for the result every few seconds.
  const [waitingUntil, setWaitingUntil] = useState<number | null>(null)
  const preferences = useQuery({
    queryKey: QUERY_KEY,
    retry: false,
    queryFn: ({ signal }) => getNotificationPreferences({ auth: true, signal }),
    refetchInterval: () => (waitingUntil !== null && Date.now() < waitingUntil ? POLL_MS : false),
  })
  const [emailEnabled, setEmailEnabled] = useState<boolean | null>(null)
  const [telegramEnabled, setTelegramEnabled] = useState<boolean | null>(null)
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [link, setLink] = useState<TelegramLink | null>(null)
  const [linkPending, setLinkPending] = useState(false)
  const [unlinkPending, setUnlinkPending] = useState(false)
  const [telegramError, setTelegramError] = useState<string | null>(null)

  useEffect(() => {
    if (!preferences.data) return
    setEmailEnabled(preferences.data.email_enabled)
    setTelegramEnabled(preferences.data.telegram_enabled)
  }, [preferences.data])

  const linked = preferences.data?.telegram_linked ?? false
  useEffect(() => {
    if (!linked) return
    setLink(null)
    setWaitingUntil(null)
  }, [linked])

  if (preferences.isPending) {
    return (
      <div className="settings__panel" aria-busy="true">
        <Skeleton height={44} />
        <Skeleton width={160} height={44} />
      </div>
    )
  }

  if (preferences.isError || !preferences.data) {
    return (
      <div className="settings__panel">
        <ErrorMessage>
          {isApiError(preferences.error) ? preferences.error.detail : 'Нет соединения с сервером'}
        </ErrorMessage>
        <Button variant="normal" onClick={() => void preferences.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  const stored: NotificationPreferences = preferences.data
  const selectedEmail = emailEnabled ?? stored.email_enabled
  const selectedTelegram = telegramEnabled ?? stored.telegram_enabled
  const dirty =
    selectedEmail !== stored.email_enabled || selectedTelegram !== stored.telegram_enabled

  async function save() {
    if (!dirty || pending) return
    setPending(true)
    setFailure(null)
    setSaved(false)
    try {
      const next = await updateNotificationPreferences(
        { email_enabled: selectedEmail, telegram_enabled: selectedTelegram },
        { auth: true },
      )
      queryClient.setQueryData(QUERY_KEY, next)
      setEmailEnabled(next.email_enabled)
      setTelegramEnabled(next.telegram_enabled)
      setSaved(true)
    } catch (error) {
      setFailure(isApiError(error) ? error.detail || 'Не удалось сохранить' : 'Нет соединения с сервером')
    } finally {
      setPending(false)
    }
  }

  async function connect() {
    if (linkPending) return
    setLinkPending(true)
    setTelegramError(null)
    try {
      const next = await linkTelegram({ auth: true })
      if (!next || !isTelegramLink(next.deep_link)) {
        setTelegramError('Не удалось получить ссылку на Telegram')
        return
      }
      const seconds = Number.parseInt(next.expires_in, 10)
      setLink(next)
      setWaitingUntil(Date.now() + (Number.isFinite(seconds) ? seconds : 900) * 1000)
    } catch (error) {
      setTelegramError(telegramFailure(error))
    } finally {
      setLinkPending(false)
    }
  }

  async function disconnect() {
    if (unlinkPending) return
    setUnlinkPending(true)
    setTelegramError(null)
    try {
      await unlinkTelegram({ auth: true })
      await queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    } catch (error) {
      setTelegramError(telegramFailure(error))
    } finally {
      setUnlinkPending(false)
    }
  }

  function setSelectedEmail(value: boolean) {
    setSaved(false)
    setEmailEnabled(value)
  }

  function setSelectedTelegram(value: boolean) {
    setSaved(false)
    setTelegramEnabled(value)
  }

  return (
    <div className="settings__panel">
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      {saved ? (
        <p className="settings__note" role="status">
          Настройки сохранены.
        </p>
      ) : (
        <p className="settings__note">{emailNote[role]}</p>
      )}
      <Switch label="Письма" checked={selectedEmail} disabled={pending} onCheckedChange={setSelectedEmail} />

      <h2>Telegram</h2>
      {telegramError ? <ErrorMessage>{telegramError}</ErrorMessage> : null}
      {linked ? (
        <>
          <p className="settings__note" role="status">
            Telegram подключён. Уведомления приходят в чат с ботом.
          </p>
          <Switch
            label="Уведомления в Telegram"
            checked={selectedTelegram}
            disabled={pending}
            onCheckedChange={setSelectedTelegram}
          />
          <div className="settings__actions">
            <Button
              variant="danger"
              disabled={unlinkPending}
              aria-busy={unlinkPending || undefined}
              onClick={() => void disconnect()}
            >
              {unlinkPending ? 'Отключаем…' : 'Отключить Telegram'}
            </Button>
          </div>
        </>
      ) : link ? (
        <>
          <p className="settings__note" role="status">
            Откройте Telegram и нажмите «Start». Ссылка действует 15 минут, здесь всё обновится само.
          </p>
          <div className="settings__actions">
            <a className="button button--primary" href={link.deep_link} target="_blank" rel="noreferrer">
              Открыть Telegram
            </a>
            <Button variant="quiet" onClick={() => void connect()} disabled={linkPending}>
              Новая ссылка
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="settings__note">
            Подключите бота, чтобы получать уведомления о записях в Telegram. Письма при этом
            продолжат приходить, если они включены.
          </p>
          <div className="settings__actions">
            <Button
              variant="primary"
              disabled={linkPending}
              aria-busy={linkPending || undefined}
              onClick={() => void connect()}
            >
              {linkPending ? 'Готовим ссылку…' : 'Подключить Telegram'}
            </Button>
          </div>
        </>
      )}

      <Button variant="primary" disabled={!dirty || pending} aria-busy={pending || undefined} onClick={() => void save()}>
        {pending ? 'Сохраняем…' : 'Сохранить'}
      </Button>
    </div>
  )
}
