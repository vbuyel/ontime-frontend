import { useQueries } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { getOrganization } from '@/api/organizations.ts'
import { listServices } from '@/api/services.ts'
import type { Address, Organization, Service } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { useCurrentPosition, type PositionState } from '@/features/catalog/useCurrentPosition.ts'
import { formatAddressLine, geocodeAddressLine, type GeoPoint } from '@/features/settings/addressForm.ts'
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
  addressFilterActive,
  distanceKm,
  findServices,
  formatDistance,
  isServiceSort,
  matchesAddressFilter,
  parseMaxParam,
  type AddressFilter,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'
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
  return isServiceSort(value, true) ? value : 'price'
}

function readAddressPart(params: URLSearchParams, key: 'city' | 'street' | 'building'): string {
  return params.get(key)?.trim() ?? ''
}

function readAddressFilter(params: URLSearchParams): AddressFilter {
  return {
    city: readAddressPart(params, 'city'),
    street: readAddressPart(params, 'street'),
    building: readAddressPart(params, 'building'),
  }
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

function NearbyStatus({ state, onRetry }: { state: PositionState; onRetry: () => void }) {
  if (state.status === 'idle' || state.status === 'ready') return null
  if (state.status === 'pending') {
    return (
      <p className="storefront__geo" role="status">
        Определяем ваше местоположение…
      </p>
    )
  }
  return (
    <div className="storefront__geo" role="status">
      <span>
        {state.status === 'denied'
          ? 'Нет доступа к местоположению. Разрешите его в настройках браузера. Пока услуги отсортированы по стоимости.'
          : 'Не удалось определить местоположение. Пока услуги отсортированы по стоимости.'}
      </span>
      <Button type="button" variant="quiet" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  )
}

function CatalogServiceCard({
  service,
  salon,
  distance,
}: {
  service: Service
  salon: { name: string; address: string | null } | undefined
  /** Km from the user; shown only when sorting by distance. */
  distance?: number | null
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
            {distance != null ? <span className="service-card__distance">{formatDistance(distance)} от вас</span> : null}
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
  const address = readAddressFilter(params)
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
    city: string
    street: string
    building: string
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
        if (patch.city) updated.set('city', patch.city)
        else updated.delete('city')
        if (patch.street) updated.set('street', patch.street)
        else updated.delete('street')
        if (patch.building) updated.set('building', patch.building)
        else updated.delete('building')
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
  const loadedOrgIds = useMemo(() => uniqueOrgIds(loaded), [loaded])

  const organizations = useQueries({
    queries: loadedOrgIds.map((id) => ({
      queryKey: ['organization', id],
      queryFn: ({ signal }: { signal: AbortSignal }) => getOrganization(id, { signal }),
      staleTime: 60_000,
      retry: false,
    })),
  })

  const orgById = useMemo(() => {
    const map = new Map<string, Organization>()
    loadedOrgIds.forEach((id, index) => {
      const row = organizations[index]
      if (row?.isSuccess) map.set(id, row.data)
    })
    return map
  }, [loadedOrgIds, organizations])

  const addressByOrg = useMemo(() => {
    const map = new Map<string, Address | null>()
    for (const [id, organization] of orgById) {
      map.set(id, organization.address)
    }
    return map
  }, [orgById])

  const nearby = sort === 'distance'
  const position = useCurrentPosition(nearby)
  const userPoint = position.state.status === 'ready' ? position.state.point : null

  /** Org address lines, geocoded only while sorting by distance (cached per line). */
  const addressLines = useMemo(() => {
    const lines: { id: string; line: string }[] = []
    for (const [id, organization] of orgById) {
      const line = formatAddressLine(organization.address)
      if (line) lines.push({ id, line })
    }
    return lines
  }, [orgById])

  const geocoded = useQueries({
    queries: addressLines.map(({ line }) => ({
      queryKey: ['geocode', line],
      queryFn: ({ signal }: { signal: AbortSignal }) => geocodeAddressLine(line, signal),
      enabled: userPoint != null,
      staleTime: Infinity,
      retry: false,
    })),
  })

  const kmByOrg = useMemo(() => {
    const map = new Map<string, number>()
    if (!userPoint) return map
    addressLines.forEach(({ id }, index) => {
      const point: GeoPoint | null | undefined = geocoded[index]?.data
      if (point) map.set(id, distanceKm(userPoint, point))
    })
    return map
  }, [userPoint, addressLines, geocoded])

  const orgsReady = organizations.every((row) => !row.isPending)
  const needsAddressFilter = addressFilterActive(address)

  const findOptions = useMemo(
    () => ({
      durationMax,
      priceMax,
      sort,
      accept: (service: Service) => {
        if (!needsAddressFilter) return true
        if (!orgsReady) return true
        return matchesAddressFilter(addressByOrg.get(service.organization_id), address)
      },
      distance: userPoint ? (service: Service) => kmByOrg.get(service.organization_id) ?? null : undefined,
    }),
    [durationMax, priceMax, sort, needsAddressFilter, orgsReady, addressByOrg, address, userPoint, kmByOrg],
  )

  const visible = useMemo(() => findServices(loaded, findOptions), [loaded, findOptions])

  const orgLabels = useMemo(() => {
    const labels = new Map<string, { name: string; address: string | null }>()
    for (const service of visible) {
      const organization = orgById.get(service.organization_id)
      if (!organization || labels.has(organization.id)) continue
      labels.set(organization.id, {
        name: organization.name,
        address: formatAddressLine(organization.address),
      })
    }
    return labels
  }, [visible, orgById])

  const filtered = Boolean(q) || durationMax != null || priceMax != null || needsAddressFilter
  const emptyTitle = filtered ? 'Ничего не найдено' : 'Пока нет услуг'
  const emptyText = filtered
    ? 'Нет услуг с таким названием, адресом, длительностью или ценой. Смените поиск или фильтр.'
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
        addressFilters
        nearbySort
        city={address.city}
        street={address.street}
        building={address.building}
        onApply={patchParams}
      />
      {nearby ? <NearbyStatus state={position.state} onRetry={position.retry} /> : null}
      <section className="storefront__section" aria-label="Услуги">
        <CursorList
          query={services}
          emptyTitle={emptyTitle}
          emptyText={emptyText}
          transform={(items) => findServices(items, findOptions)}
          renderItem={(service) => (
            <CatalogServiceCard
              key={service.id}
              service={service}
              salon={orgLabels.get(service.organization_id)}
              distance={userPoint ? (kmByOrg.get(service.organization_id) ?? null) : undefined}
            />
          )}
        />
      </section>
    </div>
  )
}
