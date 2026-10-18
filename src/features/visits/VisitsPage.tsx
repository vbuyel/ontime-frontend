import { useInfiniteQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { bookingsApi } from '@/api/bookings.ts'
import type { Page } from '@/api/http.ts'
import type { Booking } from '@/api/types.ts'
import { VisitRow } from '@/features/visits/list/VisitRow.tsx'
import { WatchList } from '@/features/visits/WatchList.tsx'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import { usePageReturn } from '@/ui/usePageReturn.ts'
import './visits.css'

const pageLimit = 50

type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>
type VisitWindow = 'upcoming' | 'past'

function useBookingPages(kind: VisitWindow, boundary: string): BookingPages {
  return useInfiniteQuery({
    queryKey: ['bookings', kind, boundary],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const range = kind === 'upcoming' ? { from: boundary } : { to: boundary }
      return bookingsApi.list({ ...range, cursor: pageParam, limit: pageLimit }, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })
}

function pageItems(query: BookingPages): Booking[] {
  return query.data?.pages.flatMap((page) => page.items) ?? []
}

function isLoadedEmpty(query: BookingPages): boolean {
  return query.isSuccess && pageItems(query).length === 0
}

/** "Now" splits upcoming from past; it moves on whenever the client comes back to the tab. */
function useBoundary(): string {
  const [boundary, setBoundary] = useState(() => new Date().toISOString())
  usePageReturn(() => setBoundary(new Date().toISOString()))
  return boundary
}

export function VisitsPage() {
  const boundary = useBoundary()
  const upcoming = useBookingPages('upcoming', boundary)
  const past = useBookingPages('past', boundary)
  const noSalonYet = isLoadedEmpty(upcoming) && isLoadedEmpty(past)
  const tabs = [
    { id: 'upcoming', label: 'Предстоящие', content: <BookingList query={upcoming} noSalonYet={noSalonYet} /> },
    { id: 'past', label: 'Прошедшие', content: <BookingList query={past} noSalonYet={noSalonYet} /> },
    { id: 'watches', label: 'Ожидание', content: <WatchList /> },
  ]
  return (
    <div className="visits">
      <h1>Мои визиты</h1>
      <Tabs label="Визиты" defaultValue="upcoming" tabs={tabs} />
    </div>
  )
}

function BookingList({ query, noSalonYet }: { query: BookingPages; noSalonYet: boolean }) {
  if (query.isPending) return <LoadingBlock className="visits__list" bars={[120, 120]} />
  if (query.isError && !query.data) {
    return <RetryBlock className="visits__list" message={errorText(query.error)} onRetry={() => void query.refetch()} />
  }
  const items = pageItems(query)
  if (items.length === 0) return <NoVisits noSalonYet={noSalonYet} />
  return (
    <div className="visits__list" aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((booking) => (
        <VisitRow key={booking.id} booking={booking} />
      ))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      <LoadMoreButton query={query} />
    </div>
  )
}

/** A client with no visits at all is sent to the catalog. */
function NoVisits({ noSalonYet }: { noSalonYet: boolean }) {
  const action = noSalonYet ? (
    <Link className="button button--primary" to="/catalog">
      Открыть каталог
    </Link>
  ) : undefined
  const text = noSalonYet ? 'Выберите услугу в каталоге и запишитесь.' : undefined
  return <EmptyState title="Пока нет визитов" text={text} action={action} />
}
