import { useQueries } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getOrganization } from '@/api/organizations.ts'
import { listServices } from '@/api/services.ts'
import type { Service } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { formatAddressLine } from '@/features/settings/addressForm.ts'
import { serviceBookingPath } from '@/features/storefront/format.ts'
import { OrgAddressMap, OrgAddressText, useOrgGeoPoint } from '@/features/storefront/OrgAddressMap.tsx'
import { AccountLink, CursorList, useCursorQuery } from '@/features/storefront/parts.tsx'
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
import { Skeleton } from '@/ui/Skeleton.tsx'
import '@/features/storefront/storefront.css'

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

function uniqueOrgIds(services: readonly Service[]): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const service of services) {
    const id = service.organization_id
    if (!id || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

function CatalogServiceCard({
  service,
  salon,
}: {
  service: Service
  salon: { name: string; address: string | null } | undefined
}) {
  const point = useOrgGeoPoint(salon?.address ?? null)

  return (
    <ServiceCard
      name={service.name}
      durationMinutes={service.duration_minutes}
      cost={service.cost}
      currency={service.currency}
      salon={
        salon ? (
          <div className="service-card__salon-block">
            <Link className="text-link" to={`/b/${service.organization_id}`}>
              {salon.name}
            </Link>
            {salon.address ? <OrgAddressText addressLine={salon.address} point={point} /> : null}
          </div>
        ) : (
          <Skeleton width={160} height={20} />
        )
      }
      map={
        salon?.address ? (
          <OrgAddressMap addressLine={salon.address} organizationName={salon.name} point={point} />
        ) : undefined
      }
      action={
        <ServiceCardLink to={serviceBookingPath(service.organization_id, service.id)}>Записаться</ServiceCardLink>
      }
    />
  )
}

export function CatalogPage() {
  const auth = useAuth()
  const inClientShell = auth.user?.role === 'customer'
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

  /** auth:false so staff/admin also see every organization, not only their own. */
  const services = useCursorQuery<Service>(
    ['catalog', 'services', q],
    (cursor, signal) =>
      listServices(
        { active: true, q: q || undefined, cursor, limit: 50 },
        { auth: false, signal },
      ),
    true,
  )

  const loaded = useMemo(
    () => services.data?.pages.flatMap((page) => page.items) ?? [],
    [services.data],
  )
  const visible = useMemo(
    () => findServices(loaded, { durationMax, priceMax, sort }),
    [loaded, durationMax, priceMax, sort],
  )
  const orgIds = useMemo(() => uniqueOrgIds(visible), [visible])

  const organizations = useQueries({
    queries: orgIds.map((id) => ({
      queryKey: ['organization', id],
      queryFn: ({ signal }: { signal: AbortSignal }) => getOrganization(id, { signal }),
      staleTime: 60_000,
      retry: false,
    })),
  })

  const orgLabels = useMemo(() => {
    const labels = new Map<string, { name: string; address: string | null }>()
    orgIds.forEach((id, index) => {
      const row = organizations[index]
      if (!row?.isSuccess) return
      labels.set(id, { name: row.data.name, address: formatAddressLine(row.data.address) })
    })
    return labels
  }, [orgIds, organizations])

  const filtered = Boolean(q) || durationMax != null || priceMax != null
  const emptyTitle = filtered ? 'Ничего не найдено' : 'Пока нет услуг'
  const emptyText = filtered
    ? 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.'
    : 'Организации ещё не добавили услуги в каталог.'

  return (
    <div className="storefront">
      <div className="storefront__top">
        <h1>Каталог услуг</h1>
        {inClientShell ? null : <AccountLink />}
      </div>
      <p className="storefront__note">Все активные услуги организаций. Выберите услугу, чтобы записаться.</p>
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
        <CursorList
          query={services}
          emptyTitle={emptyTitle}
          emptyText={emptyText}
          transform={(items) => findServices(items, { durationMax, priceMax, sort })}
          renderItem={(service) => (
            <CatalogServiceCard
              key={service.id}
              service={service}
              salon={orgLabels.get(service.organization_id)}
            />
          )}
        />
      </section>
    </div>
  )
}
