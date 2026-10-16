import { Link } from 'react-router'
import type { Booking } from '@/api/types.ts'
import { StatusBadge, type VisitFacts } from '@/features/visits/FactLines.tsx'
import { formatMoney, formatVisitInterval, formatVisitMoment, visitCurrency } from '@/features/visits/format.ts'
import { surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

/** One of the client's visits: service, master, time, money and status. */
export function VisitRow({ booking }: { booking: Booking }) {
  const facts = useVisitFacts(booking, false)
  const serviceName = facts.service.data?.name
  return (
    <ListCard title={serviceName}>
      {facts.service.isPending ? <Skeleton width="70%" height={24} /> : null}
      {facts.service.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.service.error) ? 'Не удалось загрузить' : 'Услуга недоступна'}
        </span>
      ) : null}
      <MasterLines facts={facts} />
      <TimeLine facts={facts} booking={booking} />
      <MoneyLines facts={facts} booking={booking} />
      <HoldLine facts={facts} booking={booking} />
      <StatusBadge booking={booking} />
      <OpenLink booking={booking} serviceName={serviceName} />
    </ListCard>
  )
}

function OpenLink({ booking, serviceName }: { booking: Booking; serviceName: string | undefined }) {
  return (
    <div className="visit-row__action">
      <Link
        className="button button--normal"
        to={`/visits/${booking.id}`}
        aria-label={serviceName ? `Открыть, ${serviceName}` : 'Открыть'}
      >
        Открыть
      </Link>
    </div>
  )
}

function MasterLines({ facts }: { facts: VisitFacts }) {
  const masterName = facts.personnel.data?.name
  return (
    <>
      {facts.personnel.isPending ? <Skeleton width="50%" height={20} /> : null}
      {masterName ? <span className="visit-row__line">{masterName}</span> : null}
      {facts.personnel.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.personnel.error) ? 'Не удалось загрузить' : 'Мастер недоступен'}
        </span>
      ) : null}
    </>
  )
}

type RowProps = { facts: VisitFacts; booking: Booking }

function TimeLine({ facts, booking }: RowProps) {
  if (facts.organization.isPending) return <Skeleton width="80%" height={20} />
  const timeZone = facts.organization.data?.timezone
  const when = timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null
  return <span className="visit-row__line">{when ?? 'Время организации неизвестно'}</span>
}

function MoneyLines({ facts, booking }: RowProps) {
  const currency = visitCurrency(booking.currency, facts.service.data?.currency)
  return (
    <>
      <span className="visit-row__line">Комиссия {formatMoney(booking.platform_fee_amount, currency)}</span>
      <span className="visit-row__line">Стоимость услуги {formatMoney(booking.total_amount, currency)}</span>
    </>
  )
}

/** How long a held visit is kept without confirmation. */
function HoldLine({ facts, booking }: RowProps) {
  if (booking.status !== 'held' || !booking.held_until) return null
  const timeZone = facts.organization.data?.timezone
  const heldUntil = timeZone ? formatVisitMoment(booking.held_until, timeZone) : null
  if (heldUntil) return <span className="visit-row__line">Держится до {heldUntil}</span>
  if (facts.organization.isPending) return null
  return <span className="visit-row__line">Держится до: время организации неизвестно</span>
}
