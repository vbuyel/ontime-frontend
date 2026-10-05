import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getNotificationPreferences, updateNotificationPreferences } from '@/api/notifications.ts'
import { isApiError } from '@/api/http.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Switch } from '@/ui/Switch.tsx'

export function NotificationsPanel() {
  const queryClient = useQueryClient()
  const preferences = useQuery({
    queryKey: ['notification-preferences'],
    retry: false,
    queryFn: ({ signal }) => getNotificationPreferences({ auth: true, signal }),
  })
  const [emailEnabled, setEmailEnabled] = useState<boolean | null>(null)
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState<boolean | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (!preferences.data) return
    setEmailEnabled(preferences.data.email_enabled)
  }, [preferences.data])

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

  const stored = preferences.data
  const selected = emailEnabled ?? stored.email_enabled
  const dirty = selected !== stored.email_enabled

  async function save() {
    if (!dirty || pending) return
    setPending(true)
    setFailure(null)
    setSaved(null)
    try {
      const next = await updateNotificationPreferences(
        // Viber is not shown. The stored flag goes back unchanged.
        { email_enabled: selected, viber_enabled: stored.viber_enabled },
        { auth: true },
      )
      queryClient.setQueryData(['notification-preferences'], next)
      setEmailEnabled(next.email_enabled)
      setSaved(next.email_enabled)
    } catch (error) {
      setFailure(isApiError(error) ? error.detail || 'Не удалось сохранить' : 'Нет соединения с сервером')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="settings__panel">
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      {saved !== null ? (
        <p className="settings__note" role="status">
          {saved ? 'Письма включены.' : 'Письма выключены.'}
        </p>
      ) : (
        <p className="settings__note">Письма о записях можно включить или выключить.</p>
      )}
      <Switch label="Письма" checked={selected} disabled={pending} onCheckedChange={setEmailEnabled} />
      <Button variant="primary" disabled={!dirty || pending} aria-busy={pending || undefined} onClick={() => void save()}>
        {pending ? 'Сохраняем…' : 'Сохранить'}
      </Button>
    </div>
  )
}
