import type { PreferenceDraft } from '@/features/settings/notifications/usePreferenceDraft.ts'

/** The reminder times the server accepts (minutes before the visit), longest first. */
const REMINDER_CHOICES: { minutes: number; label: string }[] = [
  { minutes: 4320, label: 'За 3 дня' },
  { minutes: 1440, label: 'За сутки' },
  { minutes: 720, label: 'За 12 часов' },
  { minutes: 180, label: 'За 3 часа' },
  { minutes: 60, label: 'За 1 час' },
]
const MAX_REMINDERS = 3

function toggled(selected: number[], minutes: number): number[] {
  if (selected.includes(minutes)) return selected.filter((lead) => lead !== minutes)
  return [...selected, minutes]
}

/** 1 to 3 times; the last one cannot be switched off and a fourth cannot be added. */
export function ReminderSection({ draft }: { draft: PreferenceDraft }) {
  const selected = draft.selectedLeads
  return (
    <fieldset className="settings__reminders" disabled={draft.pending}>
      <legend>
        <h2>Напоминания о записи</h2>
      </legend>
      <p className="settings__note">
        Выберите, когда напоминать (от 1 до {MAX_REMINDERS}). В Telegram под напоминанием
        есть кнопки «Приду» и «Отменить».
      </p>
      {REMINDER_CHOICES.map(({ minutes, label }) => {
        const checked = selected.includes(minutes)
        const blocked = checked ? selected.length === 1 : selected.length >= MAX_REMINDERS
        return (
          <label key={minutes} className="settings__reminder">
            <input
              type="checkbox"
              checked={checked}
              disabled={blocked}
              onChange={() => draft.selectLeads(toggled(selected, minutes))}
            />
            {label}
          </label>
        )
      })}
    </fieldset>
  )
}
