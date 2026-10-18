import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { isApiError } from '@/api/http.ts'
import { notificationsApi } from '@/api/notifications.ts'
import type { NotificationPreferences, Role } from '@/api/types.ts'
import { ReminderSection } from '@/features/settings/notifications/ReminderSection.tsx'
import { TelegramSection } from '@/features/settings/notifications/TelegramSection.tsx'
import { usePreferenceDraft, type PreferenceDraft } from '@/features/settings/notifications/usePreferenceDraft.ts'
import { PREFERENCES_KEY, useTelegram, type TelegramState } from '@/features/settings/notifications/useTelegram.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Switch } from '@/ui/Switch.tsx'

const POLL_MS = 3000

const emailNote: Record<Role, string> = {
  customer: 'Письма о ваших записях можно включить или выключить.',
  staff: 'Письма о ваших записях и записях к вам можно включить или выключить.',
  admin: 'Письма о записях в организации можно включить или выключить.',
}

/** While the user is in Telegram confirming the link, look for the result every few seconds. */
function usePreferences() {
  const [waitingUntil, setWaitingUntil] = useState<number | null>(null)
  const preferences = useQuery({
    queryKey: PREFERENCES_KEY,
    retry: false,
    queryFn: ({ signal }) => notificationsApi.getPreferences({ auth: true, signal }),
    refetchInterval: () => (waitingUntil !== null && Date.now() < waitingUntil ? POLL_MS : false),
  })
  const telegram = useTelegram(preferences.data?.telegram_linked ?? false, setWaitingUntil)
  return { preferences, telegram }
}

export function NotificationsPanel({ role }: { role: Role }) {
  const { preferences, telegram } = usePreferences()
  if (preferences.isPending) {
    return (
      <div className="settings__panel" aria-busy="true">
        <Skeleton height={44} />
        <Skeleton width={160} height={44} />
      </div>
    )
  }
  if (preferences.isError || !preferences.data) {
    const message = isApiError(preferences.error) ? preferences.error.detail : 'Нет соединения с сервером'
    return <RetryBlock className="settings__panel" message={message} onRetry={() => void preferences.refetch()} />
  }
  return <PreferencesForm role={role} stored={preferences.data} telegram={telegram} />
}

type PreferencesFormProps = { role: Role; stored: NotificationPreferences; telegram: TelegramState }

function PreferencesForm({ role, stored, telegram }: PreferencesFormProps) {
  const draft = usePreferenceDraft(stored)
  return (
    <div className="settings__panel">
      <EmailSection role={role} draft={draft} />
      <TelegramSection telegram={telegram} draft={draft} />
      <ReminderSection draft={draft} />
      <BusyButton
        variant="primary"
        pending={draft.pending}
        disabled={!draft.dirty || draft.pending}
        busyLabel="Сохраняем…"
        onClick={() => void draft.save()}
      >
        Сохранить
      </BusyButton>
    </div>
  )
}

function EmailSection({ role, draft }: { role: Role; draft: PreferenceDraft }) {
  return (
    <>
      {draft.failure ? <ErrorMessage>{draft.failure}</ErrorMessage> : null}
      {draft.saved ? (
        <p className="settings__note" role="status">
          Настройки сохранены.
        </p>
      ) : (
        <p className="settings__note">{emailNote[role]}</p>
      )}
      <Switch
        label="Письма"
        checked={draft.selectedEmail}
        disabled={draft.pending}
        onCheckedChange={draft.selectEmail}
      />
    </>
  )
}
