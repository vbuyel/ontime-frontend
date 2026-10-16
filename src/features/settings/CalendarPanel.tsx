import type { GoogleCalendarStatus, Role } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'
import { DisconnectDialog } from '@/features/settings/calendar/DisconnectDialog.tsx'
import { useCalendar, type CalendarState } from '@/features/settings/calendar/useCalendar.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

const LOADING_BARS = [24, { height: 44, width: '180px' }]

const GOOGLE_CALENDAR_URL = 'https://calendar.google.com'

/** The organization's calendar (admin) or the master's own one. */
const COPY = {
  business: {
    title: 'Календарь организации',
    notConnected: 'Календарь организации не подключён.',
    explain:
      'После подключения подтверждённые записи клиентов появятся в Google Календаре организации. ' +
      'Если у мастера указана почта, записи мастера придут на неё приглашением и появятся в Google Календаре этой почты.',
  },
  personal: {
    title: 'Свой календарь',
    notConnected: 'Свой календарь не подключён.',
    explain:
      'После подключения ваши подтверждённые записи появятся в вашем Google Календаре. ' +
      'Админ видит все записи в календаре организации.',
  },
}

type Copy = (typeof COPY)['business']

function statusText(copy: Copy, status: GoogleCalendarStatus): string {
  if (!status.connected) return copy.notConnected
  return status.scope === 'business' ? 'Подключён календарь организации.' : 'Подключён свой календарь.'
}

export function CalendarPanel({ role }: { role: Role }) {
  const calendar = useCalendar()
  const copy = can(role, 'manageOrganization') ? COPY.business : COPY.personal
  return (
    <div className="settings__panel">
      <h2>{copy.title}</h2>
      {calendar.returnKind === 'connected' ? (
        <p className="settings__note" role="status">
          Возврат из Google. Статус календаря обновлён.
        </p>
      ) : null}
      {calendar.returnKind === 'denied' ? <ErrorMessage>Подключение Google не завершено.</ErrorMessage> : null}
      {calendar.connect.error ? <ErrorMessage>{calendar.connect.error}</ErrorMessage> : null}
      <StatusState calendar={calendar} copy={copy} />
      {calendar.disconnect.confirming ? <DisconnectDialog disconnect={calendar.disconnect} /> : null}
    </div>
  )
}

function StatusState({ calendar, copy }: { calendar: CalendarState; copy: Copy }) {
  const { status, view } = calendar
  if (status.isPending) return <LoadingBlock className="settings__list" bars={LOADING_BARS} />
  if (status.isError) {
    const message = errorText(status.error)
    return <RetryBlock className="settings__list" message={message} onRetry={() => void status.refetch()} />
  }
  if (!view) return <RetryBlock message="Сервер вернул непонятный ответ" onRetry={() => void status.refetch()} />
  return (
    <>
      <p className="settings__note" role="status">
        {statusText(copy, view)}
      </p>
      <p className="settings__note">{copy.explain}</p>
      <CalendarActions calendar={calendar} connected={view.connected} />
    </>
  )
}

function CalendarActions({ calendar, connected }: { calendar: CalendarState; connected: boolean }) {
  const { busy, connect } = calendar
  return (
    <div className="settings__actions">
      <a className="button button--normal" href={GOOGLE_CALENDAR_URL} target="_blank" rel="noreferrer">
        Открыть Google Календарь
      </a>
      {connected ? (
        <Button variant="danger" disabled={busy} onClick={() => calendar.disconnect.setConfirming(true)}>
          Отключить
        </Button>
      ) : (
        <ConnectButton connect={connect} busy={busy} />
      )}
    </div>
  )
}

function ConnectButton({ connect, busy }: { connect: CalendarState['connect']; busy: boolean }) {
  return (
    <BusyButton
      variant="primary"
      pending={connect.pending}
      disabled={busy}
      busyLabel="Открываем Google…"
      onClick={() => void connect.open()}
    >
      Подключить Google
    </BusyButton>
  )
}
