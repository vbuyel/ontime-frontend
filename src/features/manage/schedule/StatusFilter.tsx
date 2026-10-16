import type { BookingStatus } from '@/api/types.ts'
import { bookingStatuses } from '@/ui/Status.tsx'

const statusOrder = [
  'held',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
  'expired',
] as const satisfies readonly BookingStatus[]

/** The set with `status` flipped, kept in display order. */
function toggled(statuses: readonly BookingStatus[], status: BookingStatus): BookingStatus[] {
  const next = statuses.includes(status) ? statuses.filter((item) => item !== status) : [...statuses, status]
  return statusOrder.filter((item) => next.includes(item))
}

type StatusFilterProps = {
  statuses: readonly BookingStatus[]
  onStatuses: (statuses: BookingStatus[]) => void
}

export function StatusFilter({ statuses, onStatuses }: StatusFilterProps) {
  return (
    <fieldset className="manage__checks">
      <legend className="field__label">Статусы</legend>
      <p className="manage__note">Если ничего не выбрано, показаны все.</p>
      {statusOrder.map((status) => (
        <label key={status} className="manage__check">
          <input
            type="checkbox"
            checked={statuses.includes(status)}
            onChange={() => onStatuses(toggled(statuses, status))}
          />
          <span>{bookingStatuses[status].label}</span>
        </label>
      ))}
    </fieldset>
  )
}
