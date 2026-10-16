import { useInfiniteQuery } from '@tanstack/react-query'
import { bookingsApi } from '@/api/bookings.ts'
import { uniquePageItems } from '@/api/pages.ts'
import type { Booking } from '@/api/types.ts'
import { salonDay } from '@/features/booking/time.ts'
import { masterLanes, type MasterLane } from '@/features/manage/model.ts'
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
import { dayBounds, isCalendarDay } from '@/features/work/day.ts'
import { DayPicker, type DayPickerClasses } from '@/features/work/DayPicker.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'

type Bounds = { from: string; to: string } | null

function useDayBookings(bounds: Bounds, masterId: string) {
  return useInfiniteQuery({
    queryKey: ['bookings', 'schedule', 'day', bounds?.from ?? '', bounds?.to ?? '', masterId],
    enabled: bounds !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const filter = { from: bounds?.from, to: bounds?.to, personnel_id: masterId || undefined }
      return bookingsApi.list({ ...filter, cursor: pageParam, limit: pageLimit }, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

/** Loaded bookings that start on `day` in the salon's time zone (and belong to the chosen master). */
function dayBookings(bookings: Booking[], day: string, timeZone: string, masterId: string): Booking[] {
  return bookings.filter((booking) => {
    if (masterId && booking.personnel_id !== masterId) return false
    const start = new Date(booking.start)
    if (Number.isNaN(start.getTime())) return false
    return salonDay(timeZone, start) === day
  })
}

type DayScheduleProps = {
  day: string | null
  today: string
  timeZone: string
  master: MasterChoice
  onDay: (day: string) => void
}

export function DaySchedule({ day, today, timeZone, master, onDay }: DayScheduleProps) {
  const selected = day && isCalendarDay(day) ? day : null
  const bounds = selected ? dayBounds(selected, timeZone) : null
  const bookings = useDayBookings(bounds, master.masterId)
  const loaded = bounds && selected ? dayBookings(uniquePageItems(bookings), selected, timeZone, master.masterId) : []
  const lanes = masterLanes(master.masters, loaded, master.masterId)
  const waiting = bounds === null || bookings.isPending || (master.personnel.isPending && !master.personnel.data)
  return (
    <div className="manage__list">
      <DayBar day={selected} today={today} onDay={onDay} />
      <MasterFilter {...master} />
      <PersonnelState personnel={master.personnel} />
      {waiting ? <LoadingBlock className="manage__list" bars={[120, 120]} /> : null}
      {waiting ? null : <DayLanes bookings={bookings} lanes={lanes} master={master} timeZone={timeZone} />}
      <MoreRows query={bookings} />
    </div>
  )
}

type DayLanesProps = { bookings: BookingPages; lanes: MasterLane[]; master: MasterChoice; timeZone: string }

function DayLanes({ bookings, lanes, master, timeZone }: DayLanesProps) {
  const listReady = Boolean(bookings.data) && !bookings.hasNextPage && !bookings.isFetchingNextPage
  return (
    <>
      <BookingsError bookings={bookings} />
      {bookings.data && lanes.length === 0 && !master.personnel.hasNextPage ? (
        <EmptyState title="Мастеров пока нет" />
      ) : null}
      {bookings.data
        ? lanes.map((lane) => <Lane key={lane.id} lane={lane} listReady={listReady} timeZone={timeZone} />)
        : null}
    </>
  )
}

function Lane({ lane, listReady, timeZone }: { lane: MasterLane; listReady: boolean; timeZone: string }) {
  return (
    <section className="manage__master" aria-label={lane.name}>
      <h2>{lane.name}</h2>
      {lane.bookings.length === 0 && listReady ? <p className="manage__note">В этот день записей нет</p> : null}
      {lane.bookings.map((booking) => (
        <ScheduleRow key={booking.id} booking={booking} timeZone={timeZone} showMaster={false} />
      ))}
    </section>
  )
}

const MANAGE_DAY: DayPickerClasses = { box: 'manage__filters', nav: 'manage__day-nav', note: 'manage__note' }

type DayBarProps = { day: string | null; today: string; onDay: (day: string) => void }

function DayBar({ day, today, onDay }: DayBarProps) {
  if (!day) return null
  return <DayPicker day={day} today={today} classes={MANAGE_DAY} onDay={onDay} />
}
