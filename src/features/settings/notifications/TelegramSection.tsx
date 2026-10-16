import type { PreferenceDraft } from '@/features/settings/notifications/usePreferenceDraft.ts'
import type { TelegramState } from '@/features/settings/notifications/useTelegram.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Switch } from '@/ui/Switch.tsx'

type TelegramSectionProps = { telegram: TelegramState; draft: PreferenceDraft }

/** Linked: its switch and unlinking; a link is waiting: open it; otherwise: get one. */
export function TelegramSection({ telegram, draft }: TelegramSectionProps) {
  return (
    <>
      <h2>Telegram</h2>
      {telegram.error ? <ErrorMessage>{telegram.error}</ErrorMessage> : null}
      <TelegramState telegram={telegram} draft={draft} />
    </>
  )
}

function TelegramState({ telegram, draft }: TelegramSectionProps) {
  if (telegram.linked) return <Linked telegram={telegram} draft={draft} />
  if (telegram.link) return <LinkWaiting telegram={telegram} deepLink={telegram.link.deep_link} />
  return <NotLinked telegram={telegram} />
}

function NotLinked({ telegram }: { telegram: TelegramState }) {
  return (
    <>
      <p className="settings__note">
        Подключите бота, чтобы получать уведомления о записях в Telegram. Письма при этом
        продолжат приходить, если они включены.
      </p>
      <div className="settings__actions">
        <BusyButton
          variant="primary"
          pending={telegram.linkPending}
          busyLabel="Готовим ссылку…"
          onClick={() => void telegram.connect()}
        >
          Подключить Telegram
        </BusyButton>
      </div>
    </>
  )
}

function Linked({ telegram, draft }: TelegramSectionProps) {
  return (
    <>
      <p className="settings__note" role="status">
        Telegram подключён. Уведомления приходят в чат с ботом.
      </p>
      <Switch
        label="Уведомления в Telegram"
        checked={draft.selectedTelegram}
        disabled={draft.pending}
        onCheckedChange={draft.selectTelegram}
      />
      <UnlinkButton telegram={telegram} />
    </>
  )
}

function UnlinkButton({ telegram }: { telegram: TelegramState }) {
  return (
    <div className="settings__actions">
      <BusyButton
        variant="danger"
        pending={telegram.unlinkPending}
        busyLabel="Отключаем…"
        onClick={() => void telegram.disconnect()}
      >
        Отключить Telegram
      </BusyButton>
    </div>
  )
}

function LinkWaiting({ telegram, deepLink }: { telegram: TelegramState; deepLink: string }) {
  return (
    <>
      <p className="settings__note" role="status">
        Откройте Telegram и нажмите «Start». Ссылка действует 15 минут, здесь всё обновится само.
      </p>
      <div className="settings__actions">
        <a className="button button--primary" href={deepLink} target="_blank" rel="noreferrer">
          Открыть Telegram
        </a>
        <Button variant="quiet" onClick={() => void telegram.connect()} disabled={telegram.linkPending}>
          Новая ссылка
        </Button>
      </div>
    </>
  )
}
