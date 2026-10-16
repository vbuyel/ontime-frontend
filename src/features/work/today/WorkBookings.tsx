import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Booking, Role } from '@/api/types.ts'
import { salonDay } from '@/features/booking/time.ts'
import { canFinishVisit, finishOpensAt } from '@/features/visits/actions.ts'
import { CustomerLines, ServiceLines, StatusBadge, visitTimeRange } from '@/features/visits/FactLines.tsx'
import { errorText, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { VisitFinishButtons } from '@/features/visits/VisitActions.tsx'
import type { DayBookings } from '@/features/work/today/useWorkDay.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { usePageReturn } from '@/ui/usePageReturn.ts'

/** The current time, re-read when the window regains focus and just after `until` passes. */
function useNow(until: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  usePageReturn(() => setNow(Date.now()), false)
  useEffect(() => {
    if (until === null || until <= Date.now()) return
    const timer = window.setTimeout(() => setNow(Date.now()), until - Date.now() + 20)
    return () => window.clearTimeout(timer)
  }, [until, now])
  return now
}

function ownDayBookings(bookings: Booking[], personnelId: string, day: string, timeZone: string): Booking[] {
  return bookings.filter((booking) => {
    if (booking.personnel_id !== personnelId) return false
    const start = new Date(booking.start)
    if (Number.isNaN(start.getTime())) return false
    return salonDay(timeZone, start) === day
  })
}

/** The earliest visit start still ahead: its "finish" buttons appear then. */
function nextStart(items: Booking[]): number | null {
  return items.reduce<number | null>((soonest, booking) => {
    const start = finishOpensAt(booking)
    if (start === null || start <= Date.now()) return soonest
    return soonest === null || start < soonest ? start : soonest
  }, null)
}

export type WorkBookingsProps = {
  query: DayBookings
  enabled: boolean
  day: string | null
  timeZone: string | undefined
  personnelId: string
  role: Role
  waiting: boolean
}

export function WorkBookings(props: WorkBookingsProps) {
  const { query, enabled, day, timeZone, personnelId } = props
  const loaded = query.data?.pages.flatMap((page) => page.items) ?? []
  const items = enabled && day && timeZone ? ownDayBookings(loaded, personnelId, day, timeZone) : []
  const now = useNow(nextStart(items))
  if (props.waiting || (enabled && query.isPending)) return <LoadingBlock className="work__list" bars={[120, 120]} />
  if (!enabled) return null
  if (query.isError && !query.data) {
    return <RetryBlock className="work__list" message={errorText(query.error)} onRetry={() => void query.refetch()} />
  }
  if (items.length === 0) return <EmptyState title="В этот день записей нет" />
  return <WorkList {...props} items={items} now={now} />
}

type WorkListProps = WorkBookingsProps & { items: Booking[]; now: number }

function WorkList({ query, items, now, timeZone, personnelId, role }: WorkListProps) {
  const row = { timeZone, personnelId, role, now }
  return (
    <div className="work__list" aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((booking) => (
        <WorkRow key={booking.id} booking={booking} {...row} />
      ))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      <LoadMoreButton query={query} />
    </div>
  )
}

type WorkRowProps = {
  booking: Booking
  timeZone: string | undefined
  personnelId: string
  role: Role
  now: number
}

function WorkRow({ booking, timeZone, personnelId, role, now }: WorkRowProps) {
  const facts = useVisitFacts(booking, true)
  const opens = finishOpensAt(booking)
  return (
    <ListCard title={visitTimeRange(booking, timeZone) ?? 'Время организации неизвестно'}>
      <CustomerLines facts={facts} />
      <ServiceLines facts={facts} trim={false} />
      <StatusBadge booking={booking} />
      {opens !== null && opens > now ? <p className="work__note">Завершить можно после начала визита.</p> : null}
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          Открыть
        </Link>
        {canFinishVisit(role, booking, personnelId, now) ? <VisitFinishButtons booking={booking} /> : null}
      </div>
    </ListCard>
  )
}
