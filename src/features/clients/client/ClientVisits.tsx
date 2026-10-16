import { Link } from 'react-router'
import type { Booking } from '@/api/types.ts'
import { ServiceLines, StatusBadge } from '@/features/visits/FactLines.tsx'
import { formatVisitInterval } from '@/features/visits/format.ts'
import { errorText, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import type { ClientVisitsQuery } from '@/features/clients/client/useClientCard.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

export function ClientVisits({ query }: { query: ClientVisitsQuery }) {
  return (
    <section className="clients__list" aria-label="Визиты клиента">
      <h2>Визиты</h2>
      <VisitList query={query} />
    </section>
  )
}

function VisitList({ query }: { query: ClientVisitsQuery }) {
  if (query.isPending) return <LoadingBlock className="clients__list" bars={[88, 88]} />
  if (query.isError && !query.data) {
    const message = errorText(query.error)
    return <RetryBlock className="clients__list" message={message} onRetry={() => void query.refetch()} />
  }
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  if (items.length === 0) return <EmptyState title="Визитов пока нет" />
  return (
    <div className="clients__list" aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((booking) => (
        <VisitRow key={booking.id} booking={booking} />
      ))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      <LoadMoreButton query={query} />
    </div>
  )
}

function VisitRow({ booking }: { booking: Booking }) {
  const facts = useVisitFacts(booking, false)
  const timeZone = facts.organization.data?.timezone
  const when = timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null
  return (
    <ListCard title={when ?? 'Время организации неизвестно'}>
      <ServiceLines facts={facts} trim={false} loadError="Не удалось загрузить услугу" />
      <StatusBadge booking={booking} />
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          Открыть
        </Link>
      </div>
    </ListCard>
  )
}
