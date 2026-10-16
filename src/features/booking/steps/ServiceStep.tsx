import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { servicesApi } from '@/api/services.ts'
import type { Service } from '@/api/types.ts'
import {
  Pick,
  PickMeta,
  StepLoading,
  StepRetry,
  errorText,
  useDebounced,
} from '@/features/booking/steps/common.tsx'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import { findServices, type ServiceSort } from '@/features/storefront/serviceFind.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'

type Filters = { durationMax: number | null; priceMax: number | null; sort: ServiceSort }

function useServiceSearch(orgId: string) {
  const [draft, setDraft] = useState('')
  const [filters, setFilters] = useState<Filters>({ durationMax: null, priceMax: null, sort: 'price' })
  const q = useDebounced(draft).trim()
  const services = useInfiniteQuery({
    queryKey: ['booking', 'services', orgId, q],
    enabled: orgId !== '',
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const filter = { organization_id: orgId, active: true, q: q || undefined }
      return servicesApi.list({ ...filter, cursor: pageParam, limit: 50 }, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })
  return { draft, setDraft, q, waiting: draft.trim() !== q, filters, setFilters, services }
}

type Search = ReturnType<typeof useServiceSearch>

/** Why the list is empty: nothing matches the search, the master has no services, or the salon has none. */
function emptyCopy({ q, filters }: Search, onlyIds: string[] | null) {
  const noFilter = filters.durationMax == null && filters.priceMax == null
  const filtered = Boolean(q) || !noFilter || Boolean(onlyIds)
  if (!filtered) return { title: 'Пока нет услуг', text: 'Организация ещё не добавила услуги.' }
  const text = onlyIds && !q && noFilter
    ? 'У вас пока нет своих услуг.'
    : 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.'
  return { title: 'Ничего не найдено', text }
}

type ServiceStepProps = {
  orgId: string
  onlyIds: string[] | null
  onPick: (service: Service) => void
}

export function ServiceStep({ orgId, onlyIds, onPick }: ServiceStepProps) {
  const search = useServiceSearch(orgId)
  return (
    <div className="book__stack">
      <ServiceFindBar
        className="book__find"
        query={search.draft}
        onQuery={search.setDraft}
        {...search.filters}
        onApply={({ durationMax, priceMax, sort }) => search.setFilters({ durationMax, priceMax, sort })}
      />
      <ServiceResults search={search} onlyIds={onlyIds} onPick={onPick} />
    </div>
  )
}

type ServiceResultsProps = { search: Search; onlyIds: string[] | null; onPick: (service: Service) => void }

function ServiceResults({ search, onlyIds, onPick }: ServiceResultsProps) {
  const { services, filters } = search
  if (search.waiting || services.isLoading) return <StepLoading />
  if (services.isError && !services.data) {
    return <StepRetry error={services.error} onRetry={() => void services.refetch()} />
  }
  const loaded = services.data?.pages.flatMap((page) => page.items) ?? []
  const accept = onlyIds ? (service: Service) => onlyIds.includes(service.id) : undefined
  const items = findServices(loaded, { ...filters, accept })
  if (items.length === 0) return <EmptyState {...emptyCopy(search, onlyIds)} />
  return (
    <div className="book__list">
      {items.map((service) => (
        <ServicePick key={service.id} service={service} onPick={onPick} />
      ))}
      {services.isFetchNextPageError ? <ErrorMessage>{errorText(services.error)}</ErrorMessage> : null}
      <LoadMoreButton query={services} />
    </div>
  )
}

function ServicePick({ service, onPick }: { service: Service; onPick: (service: Service) => void }) {
  const meta = `${formatDuration(service.duration_minutes)} · ${formatPrice(service.cost, service.currency)}`
  return <Pick title={service.name} meta={<PickMeta>{meta}</PickMeta>} onClick={() => onPick(service)} />
}
