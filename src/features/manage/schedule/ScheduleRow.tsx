import { Link } from 'react-router'
import type { Booking } from '@/api/types.ts'
import {
  CustomerLines,
  ServiceLines,
  StatusBadge,
  visitTimeRange,
  type VisitFacts,
} from '@/features/visits/FactLines.tsx'
import { useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

type ScheduleRowProps = { booking: Booking; timeZone: string; showMaster: boolean }

export function ScheduleRow({ booking, timeZone, showMaster }: ScheduleRowProps) {
  const facts = useVisitFacts(booking, true)
  return (
    <ListCard title={visitTimeRange(booking, timeZone) ?? 'Время организации неизвестно'}>
      {showMaster ? <MasterLine facts={facts} /> : null}
      <CustomerLines facts={facts} />
      <ServiceLines facts={facts} />
      <StatusBadge booking={booking} />
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          Открыть
        </Link>
      </div>
    </ListCard>
  )
}

function MasterLine({ facts }: { facts: VisitFacts }) {
  if (facts.personnel.isPending) return <Skeleton width="50%" height={20} />
  const master = facts.personnel.data?.name?.trim()
  const fallback = facts.personnel.isError ? 'Мастер недоступен' : 'Мастер'
  return <span className="visit-row__line">{master || fallback}</span>
}
