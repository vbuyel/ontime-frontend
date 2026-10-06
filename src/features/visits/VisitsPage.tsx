import { useInfiniteQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listBookings } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import type { Booking } from '@/api/types.ts'
import {
  formatMoney,
  formatVisitInterval,
  formatVisitMoment,
  isBookingStatus,
  visitCurrency,
} from '@/features/visits/format.ts'
import { errorText, surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus, Status } from '@/ui/Status.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import './visits.css'

const pageLimit = 50

type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>
type VisitWindow = 'upcoming' | 'past'

function useBookingPages(kind: VisitWindow, boundary: string): BookingPages {
  return useInfiniteQuery({
    queryKey: ['bookings', kind, boundary],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listBookings(
        {
          from: kind === 'upcoming' ? boundary : undefined,
          to: kind === 'past' ? boundary : undefined,
          cursor: pageParam,
          limit: pageLimit,
        },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })
}

function pageItems(query: BookingPages): Booking[] {
  return query.data?.pages.flatMap((page) => page.items) ?? []
}

function isLoadedEmpty(query: BookingPages): boolean {
  return query.isSuccess && pageItems(query).length === 0
}

export function VisitsPage() {
  const [boundary, setBoundary] = useState(() => new Date().toISOString())

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      setBoundary(new Date().toISOString())
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const upcoming = useBookingPages('upcoming', boundary)
  const past = useBookingPages('past', boundary)
  const noSalonYet = isLoadedEmpty(upcoming) && isLoadedEmpty(past)

  return (
    <div className="visits">
      <h1>Мои визиты</h1>
      <Tabs
        label="Визиты"
        defaultValue="upcoming"
        tabs={[
          {
            id: 'upcoming',
            label: 'Предстоящие',
            content: <BookingList query={upcoming} noSalonYet={noSalonYet} />,
          },
          {
            id: 'past',
            label: 'Прошедшие',
            content: <BookingList query={past} noSalonYet={noSalonYet} />,
          },
        ]}
      />
    </div>
  )
}

function BookingList({ query, noSalonYet }: { query: BookingPages; noSalonYet: boolean }) {
  if (query.isPending) {
    return (
      <div className="visits__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={120} />
        <Skeleton height={120} />
      </div>
    )
  }

  if (query.isError && !query.data) {
    return (
      <div className="visits__list">
        <ErrorMessage>{errorText(query.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  const items = pageItems(query)
  if (items.length === 0) {
    return (
      <EmptyState
        title="Пока нет визитов"
        text={noSalonYet ? 'Выберите услугу в каталоге и запишитесь.' : undefined}
        action={
          noSalonYet ? (
            <Link className="button button--primary" to="/catalog">
              Открыть каталог
            </Link>
          ) : undefined
        }
      />
    )
  }

  return (
    <div className="visits__list" aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((booking) => (
        <VisitRow key={booking.id} booking={booking} />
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

function VisitRow({ booking }: { booking: Booking }) {
  const facts = useVisitFacts(booking, false)
  const currency = visitCurrency(booking.currency, facts.service.data?.currency)
  const timeZone = facts.organization.data?.timezone
  const when = timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null
  const heldUntil =
    booking.status === 'held' && booking.held_until && timeZone
      ? formatVisitMoment(booking.held_until, timeZone)
      : null
  const serviceName = facts.service.data?.name
  const masterName = facts.personnel.data?.name
  const charge = formatMoney(booking.total_amount, currency)
  const fee = formatMoney(booking.platform_fee_amount, currency)

  return (
    <ListCard title={serviceName}>
      {facts.service.isPending ? <Skeleton width="70%" height={24} /> : null}
      {facts.service.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.service.error) ? 'Не удалось загрузить' : 'Услуга недоступна'}
        </span>
      ) : null}
      {facts.personnel.isPending ? <Skeleton width="50%" height={20} /> : null}
      {masterName ? <span className="visit-row__line">{masterName}</span> : null}
      {facts.personnel.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.personnel.error) ? 'Не удалось загрузить' : 'Мастер недоступен'}
        </span>
      ) : null}
      {facts.organization.isPending ? (
        <Skeleton width="80%" height={20} />
      ) : when ? (
        <span className="visit-row__line">{when}</span>
      ) : (
        <span className="visit-row__line">Время организации неизвестно</span>
      )}
      <span className="visit-row__line">Комиссия {fee}</span>
      <span className="visit-row__line">Стоимость услуги {charge}</span>
      {booking.status === 'held' && booking.held_until ? (
        heldUntil ? (
          <span className="visit-row__line">Держится до {heldUntil}</span>
        ) : facts.organization.isPending ? null : (
          <span className="visit-row__line">Держится до: время организации неизвестно</span>
        )
      ) : null}
      {isBookingStatus(booking.status) ? (
        <BookingStatus code={booking.status} />
      ) : (
        <Status tone="pending">Неизвестный статус</Status>
      )}
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`} aria-label={serviceName ? `Открыть, ${serviceName}` : 'Открыть'}>
          Открыть
        </Link>
      </div>
    </ListCard>
  )
}
