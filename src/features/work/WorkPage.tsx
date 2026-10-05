import { useInfiniteQuery, useQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listBookings } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import { getOrganization } from '@/api/organizations.ts'
import { listScheduleExceptions, listWorkingHours } from '@/api/personnel.ts'
import type { Booking } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { addDays, formatClock, formatDayLabel, salonDay } from '@/features/booking/time.ts'
import { customerName, isBookingStatus } from '@/features/visits/format.ts'
import { canFinishVisit, finishOpensAt } from '@/features/visits/actions.ts'
import { VisitFinishButtons } from '@/features/visits/VisitActions.tsx'
import { errorText, surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { dayBounds, exceptionText, isCalendarDay, weeklyHoursText } from '@/features/work/day.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus, Status } from '@/ui/Status.tsx'
import { TextField } from '@/ui/TextField.tsx'
import '@/features/visits/visits.css'
import './work.css'

const pageLimit = 50

type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>

function useNow(until: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  useEffect(() => {
    if (until === null || until <= Date.now()) return
    const timer = window.setTimeout(() => setNow(Date.now()), until - Date.now() + 20)
    return () => window.clearTimeout(timer)
  }, [until, now])
  return now
}

function pageItems(query: BookingPages): Booking[] {
  return query.data?.pages.flatMap((page) => page.items) ?? []
}

export function WorkPage() {
  const auth = useAuth()
  const user = auth.user
  const personnelId = user?.personnel_id ?? ''
  const organizationId = user?.organization_id ?? ''

  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const [day, setDay] = useState<string | null>(null)

  useEffect(() => {
    if (!today || day) return
    setDay(today)
  }, [today, day])

  const selected = day && isCalendarDay(day) ? day : null
  const bounds = selected && timeZone ? dayBounds(selected, timeZone) : null

  const bookings = useInfiniteQuery({
    queryKey: ['bookings', 'day', personnelId, bounds?.from ?? '', bounds?.to ?? ''],
    enabled: personnelId !== '' && bounds !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listBookings(
        {
          personnel_id: personnelId,
          from: bounds?.from,
          to: bounds?.to,
          cursor: pageParam,
          limit: pageLimit,
        },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const hours = useQuery({
    queryKey: ['working-hours', personnelId],
    enabled: personnelId !== '',
    retry: false,
    queryFn: ({ signal }) => listWorkingHours(personnelId, { auth: true, signal }),
  })

  const exceptions = useQuery({
    queryKey: ['schedule-exceptions', personnelId, selected ?? ''],
    enabled: personnelId !== '' && selected !== null,
    retry: false,
    queryFn: ({ signal }) =>
      listScheduleExceptions(personnelId, { from_day: selected ?? '', to_day: selected ?? '' }, { auth: true, signal }),
  })

  if (!user) return null

  if (!personnelId) {
    return (
      <div className="work">
        <h1>Сегодня</h1>
        <p className="work__note">К аккаунту не привязан мастер, поэтому день визитов недоступен.</p>
      </div>
    )
  }

  return (
    <div className="work">
      <h1>Сегодня</h1>
      <DayBar
        day={selected}
        today={today}
        pending={organization.isPending}
        failed={organization.isError || (organization.isSuccess && !timeZone)}
        error={organization.error}
        onRetry={() => void organization.refetch()}
        onDay={setDay}
      />
      <Link className="button button--primary" to="/book">
        Записать клиента
      </Link>
      {selected ? (
        <HoursBlock
          pending={hours.isPending || exceptions.isPending}
          weekly={Array.isArray(hours.data) ? weeklyHoursText(hours.data, selected) : null}
          exception={Array.isArray(exceptions.data) ? exceptionText(exceptions.data, selected) : null}
          message={
            hours.isError
              ? errorText(hours.error)
              : exceptions.isError
                ? errorText(exceptions.error)
                : hours.isSuccess || exceptions.isSuccess
                  ? 'Сервер вернул непонятный ответ'
                  : null
          }
          onRetry={() => {
            void hours.refetch()
            void exceptions.refetch()
          }}
        />
      ) : null}
      <BookingList
        query={bookings}
        enabled={bounds !== null}
        day={selected}
        timeZone={timeZone}
        personnelId={personnelId}
        waiting={organization.isPending || (organization.isSuccess && selected === null)}
      />
    </div>
  )
}

function DayBar({
  day,
  today,
  pending,
  failed,
  error,
  onRetry,
  onDay,
}: {
  day: string | null
  today: string | null
  pending: boolean
  failed: boolean
  error: unknown
  onRetry: () => void
  onDay: (day: string) => void
}) {
  if (pending) return <Skeleton height={44} width="220px" />
  if (failed || !today || !day) {
    return (
      <div className="work__list">
        <ErrorMessage>{failed ? errorText(error) : 'Часовой пояс организации неизвестен'}</ErrorMessage>
        {failed ? (
          <Button variant="normal" onClick={onRetry}>
            Повторить
          </Button>
        ) : null}
      </div>
    )
  }

  const label = formatDayLabel(day) ?? day

  return (
    <div className="work__day">
      <TextField
        label="День"
        type="date"
        value={day}
        onChange={(event) => {
          if (isCalendarDay(event.target.value)) onDay(event.target.value)
        }}
      />
      <div className="work__day-nav">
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
      <p className="work__note">{day === today ? `${label}, сегодня` : label}</p>
    </div>
  )
}

function HoursBlock({
  pending,
  weekly,
  exception,
  message,
  onRetry,
}: {
  pending: boolean
  weekly: string | null
  exception: string | null
  message: string | null
  onRetry: () => void
}) {
  const ready = weekly !== null && exception !== null
  return (
    <section className="work__hours" aria-labelledby="work-hours-title">
      <h2 id="work-hours-title">Часы на этот день</h2>
      {pending ? <Skeleton height={48} /> : null}
      {!pending && !ready && message ? (
        <>
          <ErrorMessage>{message}</ErrorMessage>
          <Button variant="normal" onClick={onRetry}>
            Повторить
          </Button>
        </>
      ) : null}
      {!pending && ready ? (
        <>
          <p>По графику: {weekly}</p>
          <p>Исключение: {exception}</p>
        </>
      ) : null}
      <p className="work__note">График меняет администратор</p>
    </section>
  )
}

function BookingList({
  query,
  enabled,
  day,
  timeZone,
  personnelId,
  waiting,
}: {
  query: BookingPages
  enabled: boolean
  day: string | null
  timeZone: string | undefined
  personnelId: string
  waiting: boolean
}) {
  const items = enabled && day && timeZone ? ownDayBookings(pageItems(query), personnelId, day, timeZone) : []
  const nextStart = items.reduce<number | null>((soonest, booking) => {
    const start = finishOpensAt(booking)
    if (start === null || start <= Date.now()) return soonest
    return soonest === null || start < soonest ? start : soonest
  }, null)
  const now = useNow(nextStart)

  if (waiting || (enabled && query.isPending)) {
    return (
      <div className="work__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={120} />
        <Skeleton height={120} />
      </div>
    )
  }

  if (!enabled) return null

  if (query.isError && !query.data) {
    return (
      <div className="work__list">
        <ErrorMessage>{errorText(query.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  if (items.length === 0) {
    return <EmptyState title="В этот день записей нет" />
  }

  return (
    <div className="work__list" aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((booking) => (
        <WorkRow key={booking.id} booking={booking} timeZone={timeZone} personnelId={personnelId} now={now} />
      ))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      {query.hasNextPage ? (
        <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </div>
  )
}

function ownDayBookings(bookings: Booking[], personnelId: string, day: string, timeZone: string): Booking[] {
  return bookings.filter((booking) => {
    if (booking.personnel_id !== personnelId) return false
    const start = new Date(booking.start)
    if (Number.isNaN(start.getTime())) return false
    return salonDay(timeZone, start) === day
  })
}

function WorkRow({
  booking,
  timeZone,
  personnelId,
  now,
}: {
  booking: Booking
  timeZone: string | undefined
  personnelId: string
  now: number
}) {
  const facts = useVisitFacts(booking, true)
  const start = timeZone ? formatClock(booking.start, timeZone) : null
  const end = timeZone ? formatClock(booking.end, timeZone) : null
  const when = start && end ? `${start}–${end}` : null
  const serviceName = facts.service.data?.name
  const clientName = facts.customer.data ? customerName(facts.customer.data) : null
  const finish = canFinishVisit('staff', booking, personnelId, now)
  const opens = finishOpensAt(booking)
  const later = opens !== null && opens > now

  return (
    <ListCard title={when ?? 'Время организации неизвестно'}>
      {facts.customer.isPending ? <Skeleton width="60%" height={20} /> : null}
      {clientName ? <span className="visit-row__line">{clientName}</span> : null}
      {facts.customer.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.customer.error) ? 'Не удалось загрузить клиента' : 'Клиент недоступен'}
        </span>
      ) : null}
      {facts.service.isPending ? <Skeleton width="70%" height={20} /> : null}
      {serviceName ? <span className="visit-row__line">{serviceName}</span> : null}
      {facts.service.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.service.error) ? 'Не удалось загрузить' : 'Услуга недоступна'}
        </span>
      ) : null}
      {isBookingStatus(booking.status) ? (
        <BookingStatus code={booking.status} />
      ) : (
        <Status tone="pending">Неизвестный статус</Status>
      )}
      {later ? <p className="work__note">Завершить можно после начала визита.</p> : null}
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          Открыть
        </Link>
        {finish ? <VisitFinishButtons booking={booking} /> : null}
      </div>
    </ListCard>
  )
}
