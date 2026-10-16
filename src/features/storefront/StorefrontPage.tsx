import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { organizationsApi } from '@/api/organizations.ts'
import { personnelApi } from '@/api/personnel.ts'
import { servicesApi } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { formatRating, serviceBookingPath } from '@/features/storefront/format.ts'
import {
  CursorList,
  SalonMissing,
  StorefrontFrame,
  organizationFallback,
  useCursorQuery,
} from '@/features/storefront/parts.tsx'
import { ServiceCard, ServiceCardLink } from '@/features/storefront/ServiceCard.tsx'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import { findServices } from '@/features/storefront/serviceFind.ts'
import { useStorefrontSearch } from '@/features/storefront/useStorefrontSearch.ts'
import { ListCard } from '@/ui/ListCard.tsx'

const PAGE_LIMIT = 50

function useServices(orgId: string, q: string) {
  return useCursorQuery<Service>(
    ['storefront', 'services', orgId, q],
    (cursor, signal) =>
      servicesApi.list({ organization_id: orgId, active: true, q, cursor, limit: PAGE_LIMIT }, { signal }),
    orgId !== '',
  )
}

function usePersonnel(orgId: string) {
  return useCursorQuery<Personnel>(
    ['storefront', 'personnel', orgId],
    (cursor, signal) => personnelApi.list({ organization_id: orgId, cursor, limit: PAGE_LIMIT }, { signal }),
    orgId !== '',
  )
}

function useStorefrontData(orgId: string, q: string) {
  const organization = useQuery({
    queryKey: ['storefront', 'organization', orgId],
    enabled: orgId !== '',
    retry: false,
    queryFn: ({ signal }) => organizationsApi.getById(orgId, { signal }),
  })
  return { organization, services: useServices(orgId, q), personnel: usePersonnel(orgId) }
}

type Data = ReturnType<typeof useStorefrontData>

type Search = ReturnType<typeof useStorefrontSearch>

function emptyCopy(filtered: boolean): { title: string; text: string } {
  if (!filtered) return { title: 'Пока нет услуг', text: 'Организация ещё не добавила услуги.' }
  return {
    title: 'Ничего не найдено',
    text: 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.',
  }
}

function ServiceOffer({ orgId, service }: { orgId: string; service: Service }) {
  const book = <ServiceCardLink to={serviceBookingPath(orgId, service.id)}>Записаться</ServiceCardLink>
  return (
    <ServiceCard
      name={service.name}
      durationMinutes={service.duration_minutes}
      cost={service.cost}
      currency={service.currency}
      action={book}
    />
  )
}

function ServicesSection({ orgId, services, search }: { orgId: string; services: Data['services']; search: Search }) {
  const { q, filters } = search
  const empty = emptyCopy(Boolean(q) || filters.durationMax != null || filters.priceMax != null)
  return (
    <section className="storefront__section" aria-label="Услуги">
      <h2>Услуги</h2>
      <CursorList
        query={services}
        emptyTitle={empty.title}
        emptyText={empty.text}
        transform={(items) => findServices(items, filters)}
        renderItem={(service) => <ServiceOffer key={service.id} orgId={orgId} service={service} />}
      />
    </section>
  )
}

function MastersSection({ orgId, personnel }: { orgId: string; personnel: Data['personnel'] }) {
  return (
    <section className="storefront__section" aria-label="Мастера">
      <h2>Мастера</h2>
      <CursorList
        query={personnel}
        emptyTitle="Пока нет мастеров"
        renderItem={(person) => (
          <ListCard key={person.id} title={person.name} meta={formatRating(person.rating_avg, person.rating_count)}>
            <div className="storefront-card__action">
              <Link className="button button--normal" to={`/b/${orgId}/masters/${person.id}`}>
                Открыть мастера
              </Link>
            </div>
          </ListCard>
        )}
      />
    </section>
  )
}

function SearchBar({ search }: { search: Search }) {
  return (
    <ServiceFindBar
      className="storefront__find"
      query={search.draft}
      onQuery={search.setDraft}
      {...search.filters}
      onApply={search.applyFilters}
    />
  )
}

export function StorefrontPage() {
  const { orgId = '' } = useParams()
  const search = useStorefrontSearch()
  const { organization, services, personnel } = useStorefrontData(orgId, search.q)
  if (orgId === '') return <SalonMissing />
  const fallback = organizationFallback(organization)
  if (fallback) return fallback
  return (
    <StorefrontFrame title={organization.data?.name}>
      <SearchBar search={search} />
      <ServicesSection orgId={orgId} services={services} search={search} />
      <MastersSection orgId={orgId} personnel={personnel} />
    </StorefrontFrame>
  )
}
