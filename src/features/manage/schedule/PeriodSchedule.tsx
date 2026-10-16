import { useInfiniteQuery } from '@tanstack/react-query'
import { bookingsApi } from '@/api/bookings.ts'
import { uniquePageItems } from '@/api/pages.ts'
import type { Booking, BookingStatus } from '@/api/types.ts'
import { periodBounds } from '@/features/manage/model.ts'
import { ScheduleRow } from '@/features/manage/schedule/ScheduleRow.tsx'
import {
  BookingsError,
  MasterFilter,
  MoreRows,
  PersonnelState,
  pageLimit,
  type BookingPages,
  type MasterChoice,
} from '@/features/manage/schedule/shared.tsx'
import { StatusFilter } from '@/features/manage/schedule/StatusFilter.tsx'
import { DayField } from '@/features/work/DayPicker.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'

type Bounds = { from: string; to: string } | null

/** The period, its filters and their setters. */
export type PeriodFilters = {
  fromDay: string | null
  toDay: string | null
  statuses: readonly BookingStatus[]
  onFrom: (day: string) => void
  onTo: (day: string) => void
  onStatuses: (statuses: BookingStatus[]) => void
}

function usePeriodBookings(bounds: Bounds, masterId: string, statuses: readonly BookingStatus[]) {
  const statusKey = [...statuses].sort().join(',')
  return useInfiniteQuery({
    queryKey: ['bookings', 'schedule', 'period', bounds?.from ?? '', bounds?.to ?? '', masterId, statusKey],
    enabled: bounds !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const status = statuses.length > 0 ? statuses : undefined
      const filter = { from: bounds?.from, to: bounds?.to, personnel_id: masterId || undefined, status }
      return bookingsApi.list({ ...filter, cursor: pageParam, limit: pageLimit }, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

function matchesFilters(booking: Booking, masterId: string, statuses: readonly BookingStatus[]): boolean {
  if (masterId && booking.personnel_id !== masterId) return false
  return statuses.length === 0 || statuses.includes(booking.status)
}

/** The query window, or the reason the chosen days do not make one. */
function periodWindow({ fromDay, toDay }: PeriodFilters, timeZone: string) {
  const rangeError = fromDay && toDay && fromDay > toDay ? 'Дата начала позже даты конца.' : undefined
  const bounds = fromDay && toDay && !rangeError ? periodBounds(fromDay, toDay, timeZone) : null
  return { rangeError, bounds }
}

type PeriodScheduleProps = { filters: PeriodFilters; timeZone: string; master: MasterChoice }

export function PeriodSchedule({ filters, timeZone, master }: PeriodScheduleProps) {
  const { statuses } = filters
  const { rangeError, bounds } = periodWindow(filters, timeZone)
  const bookings = usePeriodBookings(bounds, master.masterId, statuses)
  return (
    <div className="manage__list">
      <PeriodRange filters={filters} rangeError={rangeError} />
      <p className="manage__note">Даты в часовом поясе организации.</p>
      <MasterFilter {...master} />
      <StatusFilter statuses={statuses} onStatuses={filters.onStatuses} />
      <PersonnelState personnel={master.personnel} />
      {!rangeError && (bounds === null || bookings.isPending) ? (
        <LoadingBlock className="manage__list" bars={[120, 120]} />
      ) : null}
      <BookingsError bookings={bookings} />
      <PeriodRows bookings={bookings} master={master} statuses={statuses} timeZone={timeZone} />
      <MoreRows query={bookings} />
    </div>
  )
}

type PeriodRowsProps = {
  bookings: BookingPages
  master: MasterChoice
  statuses: readonly BookingStatus[]
  timeZone: string
}

function PeriodRows({ bookings, master, statuses, timeZone }: PeriodRowsProps) {
  if (!bookings.isSuccess) return null
  const loaded = uniquePageItems(bookings).filter((booking) => matchesFilters(booking, master.masterId, statuses))
  if (loaded.length === 0) return <EmptyState title="За этот период записей нет" />
  return loaded.map((booking) => <ScheduleRow key={booking.id} booking={booking} timeZone={timeZone} showMaster />)
}

function PeriodRange({ filters, rangeError }: { filters: PeriodFilters; rangeError: string | undefined }) {
  return (
    <div className="manage__filters">
      <DayField label="С" value={filters.fromDay} onDay={filters.onFrom} />
      <DayField label="По" value={filters.toDay} error={rangeError} onDay={filters.onTo} />
    </div>
  )
}
