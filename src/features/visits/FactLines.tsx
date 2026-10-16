import type { Booking } from '@/api/types.ts'
import { formatClock } from '@/features/booking/time.ts'
import { customerName, isBookingStatus } from '@/features/visits/format.ts'
import { surfacedError, type useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus, Status } from '@/ui/Status.tsx'

export type VisitFacts = ReturnType<typeof useVisitFacts>

/** "10:00–11:00" in the salon's zone, or null when either end cannot be shown. */
export function visitTimeRange(booking: Booking, timeZone: string | undefined): string | null {
  const start = timeZone ? formatClock(booking.start, timeZone) : null
  const end = timeZone ? formatClock(booking.end, timeZone) : null
  return start && end ? `${start}–${end}` : null
}

/** The client's name, a placeholder while it loads, or why it is missing. */
export function CustomerLines({ facts }: { facts: VisitFacts }) {
  const client = facts.customer.data ? customerName(facts.customer.data) : null
  return (
    <>
      {facts.customer.isPending ? <Skeleton width="60%" height={20} /> : null}
      {client ? <span className="visit-row__line">{client}</span> : null}
      {facts.customer.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.customer.error) ? 'Не удалось загрузить клиента' : 'Клиент недоступен'}
        </span>
      ) : null}
    </>
  )
}

type ServiceLinesProps = { facts: VisitFacts; trim?: boolean; loadError?: string }

/** The service's name, a placeholder while it loads, or why it is missing. */
export function ServiceLines({ facts, trim = true, loadError = 'Не удалось загрузить' }: ServiceLinesProps) {
  const name = facts.service.data?.name
  const service = trim ? name?.trim() : name
  return (
    <>
      {facts.service.isPending ? <Skeleton width="70%" height={20} /> : null}
      {service ? <span className="visit-row__line">{service}</span> : null}
      {facts.service.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.service.error) ? loadError : 'Услуга недоступна'}
        </span>
      ) : null}
    </>
  )
}

export function StatusBadge({ booking }: { booking: Booking }) {
  if (isBookingStatus(booking.status)) return <BookingStatus code={booking.status} />
  return <Status tone="pending">Неизвестный статус</Status>
}
