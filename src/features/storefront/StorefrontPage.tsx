import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { organizationsApi } from '@/api/organizations.ts'
import { personnelApi } from '@/api/personnel.ts'
import { servicesApi } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { formatRating, serviceBookingPath } from '@/features/storefront/format.ts'
import { CursorList, QueryAlert, SalonMissing, StorefrontFrame, isMissing, useCursorQuery } from '@/features/storefront/parts.tsx'
import { ServiceCard, ServiceCardLink } from '@/features/storefront/ServiceCard.tsx'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import {
  DURATION_SLIDER_MAX,
  DURATION_SLIDER_MIN,
  DURATION_SLIDER_STEP,
  PRICE_SLIDER_MAX,
  PRICE_SLIDER_MIN,
  PRICE_SLIDER_STEP,
  findServices,
  isServiceSort,
  parseMaxParam,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import { ListCard } from '@/ui/ListCard.tsx'

function readDurationMax(params: URLSearchParams): number | null {
  return parseMaxParam(params.get('duration'), DURATION_SLIDER_MIN, DURATION_SLIDER_MAX, DURATION_SLIDER_STEP)
}

function readPriceMax(params: URLSearchParams): number | null {
  return parseMaxParam(params.get('price'), PRICE_SLIDER_MIN, PRICE_SLIDER_MAX, PRICE_SLIDER_STEP)
}

function readSort(params: URLSearchParams): ServiceSort {
  const value = params.get('sort') ?? ''
  return isServiceSort(value) ? value : 'price'
}

export function StorefrontPage() {
  const { orgId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const durationMax = readDurationMax(params)
  const priceMax = readPriceMax(params)
  const sort = readSort(params)
  const [draft, setDraft] = useState(q)

  useEffect(() => {
    setDraft(q)
  }, [q])

  useEffect(() => {
    const next = draft.trim()
    if (next === q) return
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next) updated.set('q', next)
          else updated.delete('q')
          return updated
        },
        { replace: true },
      )
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, setParams])

  function patchParams(patch: {
    durationMax: number | null
    priceMax: number | null
    sort: ServiceSort
  }) {
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (patch.durationMax == null) updated.delete('duration')
        else updated.set('duration', String(patch.durationMax))
        if (patch.priceMax == null) updated.delete('price')
        else updated.set('price', String(patch.priceMax))
        if (patch.sort === 'price') updated.delete('sort')
        else updated.set('sort', patch.sort)
        return updated
      },
      { replace: true },
    )
  }

  const organization = useQuery({
    queryKey: ['storefront', 'organization', orgId],
    enabled: orgId !== '',
    retry: false,
    queryFn: ({ signal }) => organizationsApi.getById(orgId, { signal }),
  })

  const catalogReady = orgId !== ''

  const services = useCursorQuery<Service>(
    ['storefront', 'services', orgId, q],
    (cursor, signal) => servicesApi.list({ organization_id: orgId, active: true, q, cursor, limit: 50 }, { signal }),
    catalogReady,
  )

  const personnel = useCursorQuery<Personnel>(
    ['storefront', 'personnel', orgId],
    (cursor, signal) => personnelApi.list({ organization_id: orgId, cursor, limit: 50 }, { signal }),
    catalogReady,
  )

  if (orgId === '') return <SalonMissing />

  if (!organization.isSuccess) {
    if (organization.isError && !isMissing(organization.error)) {
      return (
        <StorefrontFrame title="Организация">
          <QueryAlert error={organization.error} onRetry={() => void organization.refetch()} />
        </StorefrontFrame>
      )
    }
    if (organization.isError) return <SalonMissing />
    return <StorefrontFrame />
  }

  const salon = organization.data
  const filtered = Boolean(q) || durationMax != null || priceMax != null
  const emptyTitle = filtered ? 'Ничего не найдено' : 'Пока нет услуг'
  const emptyText = filtered
    ? 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.'
    : 'Организация ещё не добавила услуги.'

  return (
    <StorefrontFrame title={salon.name}>
      <ServiceFindBar
        className="storefront__find"
        query={draft}
        onQuery={setDraft}
        durationMax={durationMax}
        priceMax={priceMax}
        sort={sort}
        onApply={patchParams}
      />
      <section className="storefront__section" aria-label="Услуги">
        <h2>Услуги</h2>
        <CursorList
          query={services}
          emptyTitle={emptyTitle}
          emptyText={emptyText}
          transform={(items) => findServices(items, { durationMax, priceMax, sort })}
          renderItem={(service) => (
            <ServiceCard
              key={service.id}
              name={service.name}
              durationMinutes={service.duration_minutes}
              cost={service.cost}
              currency={service.currency}
              action={
                <ServiceCardLink to={serviceBookingPath(orgId, service.id)}>Записаться</ServiceCardLink>
              }
            />
          )}
        />
      </section>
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
    </StorefrontFrame>
  )
}
