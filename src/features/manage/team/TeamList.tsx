import type { Personnel, Service } from '@/api/types.ts'
import { teamListError } from '@/features/manage/teamForm.ts'
import type { Team } from '@/features/manage/team/useTeam.ts'
import { formatRating } from '@/features/storefront/format.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

/** The master's services by name, or why they cannot be named. */
function serviceLine(person: Personnel, services: Service[] | undefined, failed: boolean): string {
  const ids = person.service_ids ?? []
  if (failed) return 'Услуги не загрузились'
  if (!services) return ''
  const names = ids
    .map((id) => services.find((service) => service.id === id)?.name)
    .filter((name): name is string => Boolean(name && name.trim() !== ''))
  if (names.length === 0 && ids.length > 0) return 'Услуга недоступна'
  if (names.length === 0) return 'Услуг нет'
  return names.join(', ')
}

export function TeamList({ team, items }: { team: Team; items: Personnel[] }) {
  const { people, services } = team
  return (
    <div className="manage__list" aria-busy={people.isFetching && !people.isFetchingNextPage ? true : undefined}>
      <ServicesError services={services} />
      {items.map((person) => (
        <MasterCard key={person.id} person={person} services={services} />
      ))}
      {people.isFetchNextPageError ? (
        <ErrorMessage>{teamListError(people.error, 'Не удалось загрузить команду')}</ErrorMessage>
      ) : null}
      <LoadMoreButton query={people} />
    </div>
  )
}

function ServicesError({ services }: { services: Team['services'] }) {
  if (!services.isError) return null
  return (
    <RetryBlock
      className="manage__list"
      message={teamListError(services.error, 'Не удалось загрузить услуги')}
      onRetry={() => void services.refetch()}
    />
  )
}

function MasterCard({ person, services }: { person: Personnel; services: Team['services'] }) {
  return (
    <ListCard
      key={person.id}
      to={`/manage/team/${person.id}`}
      title={person.name}
      meta={formatRating(person.rating_avg ?? 0, person.rating_count ?? 0)}
    >
      {services.isPending ? (
        <Skeleton width="50%" height={20} />
      ) : (
        <span className="visit-row__line">{serviceLine(person, services.data, services.isError)}</span>
      )}
    </ListCard>
  )
}
