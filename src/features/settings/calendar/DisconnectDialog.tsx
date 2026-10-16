import type { CalendarState } from '@/features/settings/calendar/useCalendar.ts'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'

const LABELS = { confirmLabel: 'Отключить', busyLabel: 'Отключаем…', cancelLabel: 'Не отключать' }

export function DisconnectDialog({ disconnect }: { disconnect: CalendarState['disconnect'] }) {
  return (
    <ConfirmDialog
      title="Отключить календарь"
      action={disconnect}
      {...LABELS}
      onConfirm={() => void disconnect.disconnect()}
      onClose={() => disconnect.setConfirming(false)}
      cancelFirst
    >
      <p className="settings__note">
        Календарь будет отключён. Занятое время из Google перестанет учитываться в слотах.
      </p>
    </ConfirmDialog>
  )
}
