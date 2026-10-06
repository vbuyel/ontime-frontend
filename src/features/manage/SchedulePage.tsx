import { useInfiniteQuery, useQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listBookings } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import { getOrganization } from '@/api/organizations.ts'
import { listPersonnel } from '@/api/personnel.ts'
import type { Booking, BookingStatus, Personnel } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { addDays, formatClock, formatDayLabel, salonDay } from '@/features/booking/time.ts'
import { masterLanes, periodBounds, weekRange } from '@/features/manage/model.ts'
import { customerName, isBookingStatus } from '@/features/visits/format.ts'
import { errorText, surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { dayBounds, isCalendarDay } from '@/features/work/day.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus as BookingStatusBadge, Status, bookingStatuses } from '@/ui/Status.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './manage.css'

const pageLimit = 10

const statusOrder = ['held', 'confirmed', 'completed', 'cancelled', 'no_show', 'expired'] as const satisfies readonly BookingStatus[]

type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>
type PersonnelPages = UseInfiniteQueryResult<InfiniteData<Page<Personnel>>, Error>
type ScheduleMode = 'day' | 'period'

function pageItems<T extends { id: string }>(query: { data?: InfiniteData<Page<T>> }): T[] {
  const items = query.data?.pages.flatMap((page) => (Array.isArray(page.items) ? page.items : [])) ?? []
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export function SchedulePage() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  const personnel = useInfiniteQuery({
    queryKey: ['personnel', 'organization'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => listPersonnel({ cursor: pageParam, limit: 50 }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const [mode, setMode] = useState<ScheduleMode>('day')
  const [day, setDay] = useState<string | null>(null)
  const [fromDay, setFromDay] = useState<string | null>(null)
  const [toDay, setToDay] = useState<string | null>(null)
  const [dayMaster, setDayMaster] = useState('')
  const [periodMaster, setPeriodMaster] = useState('')
  const [statuses, setStatuses] = useState<BookingStatus[]>([])

  useEffect(() => {
    if (!today) return
    const week = weekRange(today)
    setDay((current) => current ?? today)
    setFromDay((current) => current ?? week.from)
    setToDay((current) => current ?? week.to)
  }, [today])

  const masters = pageItems(personnel)

  return (
    <div className="manage">
      <h1>Расписание</h1>
      <Link className="button button--primary" to="/book">
        Новая запись
      </Link>
      <ZoneState
        pending={organization.isPending || organizationId === ''}
        failed={organization.isError || (organization.isSuccess && !timeZone)}
        error={organization.error}
        onRetry={() => void organization.refetch()}
      />
      {timeZone && today ? (
        <Tabs
          label="Расписание"
          value={mode}
          onValueChange={(id) => {
            if (id === 'day' || id === 'period') setMode(id)
          }}
          tabs={[
            {
              id: 'day',
              label: 'День',
              content: (
                <DaySchedule
                  day={day}
                  today={today}
                  timeZone={timeZone}
                  masters={masters}
                  personnel={personnel}
                  masterId={dayMaster}
                  onDay={setDay}
                  onMaster={setDayMaster}
                />
              ),
            },
            {
              id: 'period',
              label: 'Период',
              content: (
                <PeriodSchedule
                  fromDay={fromDay}
                  toDay={toDay}
                  timeZone={timeZone}
                  masters={masters}
                  personnel={personnel}
                  masterId={periodMaster}
                  statuses={statuses}
                  onFrom={setFromDay}
                  onTo={setToDay}
                  onMaster={setPeriodMaster}
                  onStatuses={setStatuses}
                />
              ),
            },
          ]}
        />
      ) : null}
    </div>
  )
}

function ZoneState({
  pending,
  failed,
  error,
  onRetry,
}: {
  pending: boolean
  failed: boolean
  error: unknown
  onRetry: () => void
}) {
  if (pending) return <Skeleton height={44} width="220px" />
  if (!failed) return null
  return (
    <div className="manage__list">
      <ErrorMessage>{error ? errorText(error) : 'Часовой пояс организации неизвестен'}</ErrorMessage>
      <Button variant="normal" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  )
}

function DaySchedule({
  day,
  today,
  timeZone,
  masters,
  personnel,
  masterId,
  onDay,
  onMaster,
}: {
  day: string | null
  today: string
  timeZone: string
  masters: Personnel[]
  personnel: PersonnelPages
  masterId: string
  onDay: (day: string) => void
  onMaster: (id: string) => void
}) {
  const selected = day && isCalendarDay(day) ? day : null
  const bounds = selected ? dayBounds(selected, timeZone) : null
  const bookings = useInfiniteQuery({
    queryKey: ['bookings', 'schedule', 'day', bounds?.from ?? '', bounds?.to ?? '', masterId],
    enabled: bounds !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listBookings(
        {
          from: bounds?.from,
          to: bounds?.to,
          personnel_id: masterId || undefined,
          cursor: pageParam,
          limit: pageLimit,
        },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const loaded = bounds && selected ? dayBookings(pageItems(bookings), selected, timeZone, masterId) : []
  const lanes = masterLanes(masters, loaded, masterId)
  const listReady = Boolean(bookings.data) && !bookings.hasNextPage && !bookings.isFetchingNextPage
  const waiting = bounds === null || bookings.isPending || (personnel.isPending && !personnel.data)

  return (
    <div className="manage__list">
      <DayBar day={selected} today={today} onDay={onDay} />
      <MasterFilter masters={masters} personnel={personnel} masterId={masterId} onMaster={onMaster} />
      <PersonnelState personnel={personnel} />
      {waiting ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={120} />
          <Skeleton height={120} />
        </div>
      ) : null}
      {!waiting && bookings.isError && !bookings.data ? (
        <div className="manage__list">
          <ErrorMessage>{errorText(bookings.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void bookings.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {!waiting && bookings.data && lanes.length === 0 && !personnel.hasNextPage ? (
        <EmptyState title="Мастеров пока нет" />
      ) : null}
      {!waiting && bookings.data
        ? lanes.map((lane) => (
            <section key={lane.id} className="manage__master" aria-label={lane.name}>
              <h2>{lane.name}</h2>
              {lane.bookings.length === 0 && listReady ? <p className="manage__note">В этот день записей нет</p> : null}
              {lane.bookings.map((booking) => (
                <ScheduleRow key={booking.id} booking={booking} timeZone={timeZone} showMaster={false} />
              ))}
            </section>
          ))
        : null}
      <MoreRows query={bookings} />
    </div>
  )
}

function PeriodSchedule({
  fromDay,
  toDay,
  timeZone,
  masters,
  personnel,
  masterId,
  statuses,
  onFrom,
  onTo,
  onMaster,
  onStatuses,
}: {
  fromDay: string | null
  toDay: string | null
  timeZone: string
  masters: Personnel[]
  personnel: PersonnelPages
  masterId: string
  statuses: readonly BookingStatus[]
  onFrom: (day: string) => void
  onTo: (day: string) => void
  onMaster: (id: string) => void
  onStatuses: (statuses: BookingStatus[]) => void
}) {
  const rangeError = fromDay && toDay && fromDay > toDay ? 'Дата начала позже даты конца.' : undefined
  const bounds = fromDay && toDay && !rangeError ? periodBounds(fromDay, toDay, timeZone) : null
  const statusKey = [...statuses].sort().join(',')
  const bookings = useInfiniteQuery({
    queryKey: ['bookings', 'schedule', 'period', bounds?.from ?? '', bounds?.to ?? '', masterId, statusKey],
    enabled: bounds !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listBookings(
        {
          from: bounds?.from,
          to: bounds?.to,
          personnel_id: masterId || undefined,
          status: statuses.length > 0 ? statuses : undefined,
          cursor: pageParam,
          limit: pageLimit,
        },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const loaded = pageItems(bookings).filter((booking) => {
    if (masterId && booking.personnel_id !== masterId) return false
    if (statuses.length > 0 && !statuses.includes(booking.status)) return false
    return true
  })

  return (
    <div className="manage__list">
      <div className="manage__filters">
        <TextField
          label="С"
          type="date"
          value={fromDay ?? ''}
          onChange={(event) => {
            if (isCalendarDay(event.target.value)) onFrom(event.target.value)
          }}
        />
        <TextField
          label="По"
          type="date"
          value={toDay ?? ''}
          error={rangeError}
          onChange={(event) => {
            if (isCalendarDay(event.target.value)) onTo(event.target.value)
          }}
        />
      </div>
      <p className="manage__note">Даты в часовом поясе организации.</p>
      <MasterFilter masters={masters} personnel={personnel} masterId={masterId} onMaster={onMaster} />
      <StatusFilter statuses={statuses} onStatuses={onStatuses} />
      <PersonnelState personnel={personnel} />
      {rangeError ? null : bounds === null || bookings.isPending ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={120} />
          <Skeleton height={120} />
        </div>
      ) : null}
      {bookings.isError && !bookings.data ? (
        <div className="manage__list">
          <ErrorMessage>{errorText(bookings.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void bookings.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {bookings.isSuccess && loaded.length === 0 ? <EmptyState title="За этот период записей нет" /> : null}
      {bookings.isSuccess
        ? loaded.map((booking) => (
            <ScheduleRow key={booking.id} booking={booking} timeZone={timeZone} showMaster />
          ))
        : null}
      <MoreRows query={bookings} />
    </div>
  )
}

function DayBar({ day, today, onDay }: { day: string | null; today: string; onDay: (day: string) => void }) {
  if (!day) return null
  const label = formatDayLabel(day) ?? day
  return (
    <div className="manage__filters">
      <TextField
        label="День"
        type="date"
        value={day}
        onChange={(event) => {
          if (isCalendarDay(event.target.value)) onDay(event.target.value)
        }}
      />
      <div className="manage__day-nav">
        <Button variant="quiet" onClick={() => onDay(addDays(day, -1))}>
          Предыдущий день
        </Button>
        {day !== today ? (
          <Button variant="quiet" onClick={() => onDay(today)}>
            Сегодня
          </Button>
        ) : null}
        <Button variant="quiet" onClick={() => onDay(addDays(day, 1))}>
          Следующий день
        </Button>
      </div>
      <p className="manage__note">{day === today ? `${label}, сегодня` : label}</p>
    </div>
  )
}

function MasterFilter({
  masters,
  personnel,
  masterId,
  onMaster,
}: {
  masters: Personnel[]
  personnel: PersonnelPages
  masterId: string
  onMaster: (id: string) => void
}) {
  if (personnel.isPending) return <Skeleton height={68} width="220px" />
  const options = masters.map((master) => ({
    value: master.id,
    label: master.name.trim() || 'Мастер',
  }))
  if (masterId && !options.some((option) => option.value === masterId)) {
    options.push({ value: masterId, label: 'Мастер' })
  }
  return (
    <>
      <SelectField
        label="Мастер"
        placeholder="Все мастера"
        value={masterId}
        options={options}
        onChange={(event) => onMaster(event.target.value)}
      />
      {personnel.hasNextPage ? (
        <Button variant="normal" disabled={personnel.isFetchingNextPage} onClick={() => void personnel.fetchNextPage()}>
          {personnel.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё мастеров'}
        </Button>
      ) : null}
    </>
  )
}

function PersonnelState({ personnel }: { personnel: PersonnelPages }) {
  if (personnel.isError && !personnel.data) {
    return (
      <div className="manage__list">
        <ErrorMessage>{errorText(personnel.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void personnel.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }
  if (personnel.isFetchNextPageError) return <ErrorMessage>{errorText(personnel.error)}</ErrorMessage>
  return null
}

function StatusFilter({
  statuses,
  onStatuses,
}: {
  statuses: readonly BookingStatus[]
  onStatuses: (statuses: BookingStatus[]) => void
}) {
  function toggle(status: BookingStatus) {
    const next = statuses.includes(status) ? statuses.filter((item) => item !== status) : [...statuses, status]
    onStatuses(statusOrder.filter((item) => next.includes(item)))
  }

  return (
    <fieldset className="manage__checks">
      <legend className="field__label">Статусы</legend>
      <p className="manage__note">Если ничего не выбрано, показаны все.</p>
      {statusOrder.map((status) => (
        <label key={status} className="manage__check">
          <input type="checkbox" checked={statuses.includes(status)} onChange={() => toggle(status)} />
          <span>{bookingStatuses[status].label}</span>
        </label>
      ))}
    </fieldset>
  )
}

function MoreRows({ query }: { query: BookingPages }) {
  if (!query.data) return null
  return (
    <>
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      {query.hasNextPage ? (
        <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </>
  )
}

function dayBookings(bookings: Booking[], day: string, timeZone: string, masterId: string): Booking[] {
  return bookings.filter((booking) => {
    if (masterId && booking.personnel_id !== masterId) return false
    const start = new Date(booking.start)
    if (Number.isNaN(start.getTime())) return false
    return salonDay(timeZone, start) === day
  })
}

function ScheduleRow({
  booking,
  timeZone,
  showMaster,
}: {
  booking: Booking
  timeZone: string
  showMaster: boolean
}) {
  const facts = useVisitFacts(booking, true)
  const start = formatClock(booking.start, timeZone)
  const end = formatClock(booking.end, timeZone)
  const when = start && end ? `${start}–${end}` : null
  const master = facts.personnel.data?.name?.trim()
  const service = facts.service.data?.name?.trim()
  const client = facts.customer.data ? customerName(facts.customer.data) : null

  return (
    <ListCard title={when ?? 'Время организации неизвестно'}>
      {showMaster ? (
        facts.personnel.isPending ? (
          <Skeleton width="50%" height={20} />
        ) : (
          <span className="visit-row__line">{master || (facts.personnel.isError ? 'Мастер недоступен' : 'Мастер')}</span>
        )
      ) : null}
      {facts.customer.isPending ? <Skeleton width="60%" height={20} /> : null}
      {client ? <span className="visit-row__line">{client}</span> : null}
      {facts.customer.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.customer.error) ? 'Не удалось загрузить клиента' : 'Клиент недоступен'}
        </span>
      ) : null}
      {facts.service.isPending ? <Skeleton width="70%" height={20} /> : null}
      {service ? <span className="visit-row__line">{service}</span> : null}
      {facts.service.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.service.error) ? 'Не удалось загрузить' : 'Услуга недоступна'}
        </span>
      ) : null}
      {isBookingStatus(booking.status) ? (
        <BookingStatusBadge code={booking.status} />
      ) : (
        <Status tone="pending">Неизвестный статус</Status>
      )}
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          Открыть
        </Link>
      </div>
    </ListCard>
  )
}
