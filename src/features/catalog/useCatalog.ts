import { useMemo } from 'react'
import { servicesApi } from '@/api/services.ts'
import type { Organization, Service } from '@/api/types.ts'
import { useCatalogParams, type CatalogFilters } from '@/features/catalog/params.ts'
import { useCatalogOrganizations, useDistances } from '@/features/catalog/useCatalogOrganizations.ts'
import { useCurrentPosition } from '@/features/catalog/useCurrentPosition.ts'
import { formatAddressLine } from '@/features/settings/addressForm.ts'
import { useCursorQuery } from '@/features/storefront/parts.tsx'
import { addressFilterActive, findServices, matchesAddressFilter } from '@/features/storefront/serviceFind.ts'

export type SalonLabel = { name: string; address: string | null; country: string | null }

/** auth:false so staff/admin also see every organization, not only their own. */
function useCatalogServices(q: string) {
  return useCursorQuery<Service>(
    ['catalog', 'services', q],
    (cursor, signal) => {
      const filter = { active: true, q: q || undefined, cursor, limit: 50 }
      return servicesApi.list(filter, { auth: false, signal })
    },
    true,
  )
}

type FindInput = {
  filters: CatalogFilters
  orgById: Map<string, Organization>
  orgsReady: boolean
  kmByOrg: Map<string, number> | null
}

/** Filters, the address filter (once organizations answered) and distances for the "nearest" sort. */
function findOptionsOf({ filters, orgById, orgsReady, kmByOrg }: FindInput) {
  const { durationMax, priceMax, sort, address } = filters
  const needsAddressFilter = addressFilterActive(address)
  return {
    durationMax,
    priceMax,
    sort,
    accept: (service: Service) => {
      if (!needsAddressFilter || !orgsReady) return true
      return matchesAddressFilter(orgById.get(service.organization_id)?.address, address)
    },
    distance: kmByOrg ? (service: Service) => kmByOrg.get(service.organization_id) ?? null : undefined,
  }
}

/** Name and address line of each organization among the visible services. */
function salonLabels(visible: Service[], orgById: Map<string, Organization>): Map<string, SalonLabel> {
  const labels = new Map<string, SalonLabel>()
  for (const service of visible) {
    const organization = orgById.get(service.organization_id)
    if (!organization || labels.has(organization.id)) continue
    labels.set(organization.id, {
      name: organization.name,
      address: formatAddressLine(organization.address),
      country: organization.address?.country ?? null,
    })
  }
  return labels
}

function emptyCopy({ q, durationMax, priceMax, address }: CatalogFilters) {
  const filtered = Boolean(q) || durationMax != null || priceMax != null || addressFilterActive(address)
  if (!filtered) return { title: 'Пока нет услуг', text: 'Организации ещё не добавили услуги в каталог.' }
  return {
    title: 'Ничего не найдено',
    text: 'Нет услуг с таким названием, адресом, длительностью или ценой. Смените поиск или фильтр.',
  }
}

/** The catalog: services of every organization, filtered and sorted in the browser. */
export function useCatalog() {
  const params = useCatalogParams()
  const { filters } = params
  const services = useCatalogServices(filters.q)
  const loaded = useMemo(() => services.data?.pages.flatMap((page) => page.items) ?? [], [services.data])
  const { orgById, orgsReady } = useCatalogOrganizations(loaded)
  const position = useCurrentPosition(filters.sort === 'distance')
  const userPoint = position.state.status === 'ready' ? position.state.point : null
  const kmByOrg = useDistances(orgById, userPoint)
  const findOptions = findOptionsOf({ filters, orgById, orgsReady, kmByOrg: userPoint ? kmByOrg : null })
  const labels = salonLabels(findServices(loaded, findOptions), orgById)
  const distanceOf = (service: Service) => (userPoint ? (kmByOrg.get(service.organization_id) ?? null) : undefined)
  return { params, services, position, findOptions, labels, distanceOf, empty: emptyCopy(filters) }
}

export type Catalog = ReturnType<typeof useCatalog>
