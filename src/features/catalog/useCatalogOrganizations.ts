import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'
import { organizationsApi } from '@/api/organizations.ts'
import type { Organization, Service } from '@/api/types.ts'
import { formatAddressLine, geocodeAddressLine, type GeoPoint } from '@/features/settings/addressForm.ts'
import { distanceKm } from '@/features/storefront/serviceFind.ts'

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

/** The organizations of the loaded services, by id, and whether all of them have answered. */
export function useCatalogOrganizations(loaded: readonly Service[]) {
  const ids = useMemo(() => uniqueOrgIds(loaded), [loaded])
  const organizations = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['organization', id],
      queryFn: ({ signal }: { signal: AbortSignal }) => organizationsApi.getById(id, { signal }),
      staleTime: 60_000,
      retry: false,
    })),
  })
  const orgById = useMemo(() => {
    const map = new Map<string, Organization>()
    ids.forEach((id, index) => {
      const row = organizations[index]
      if (row?.isSuccess) map.set(id, row.data)
    })
    return map
  }, [ids, organizations])
  return { orgById, orgsReady: organizations.every((row) => !row.isPending) }
}

function addressLinesOf(orgById: Map<string, Organization>) {
  const lines: { id: string; line: string; country: string | null }[] = []
  for (const [id, organization] of orgById) {
    const line = formatAddressLine(organization.address)
    if (line) lines.push({ id, line, country: organization.address?.country ?? null })
  }
  return lines
}

/** Address lines geocoded (and cached for good) only while `enabled`. */
function useGeocoded(addressLines: { line: string; country: string | null }[], enabled: boolean) {
  return useQueries({
    queries: addressLines.map(({ line, country }) => ({
      queryKey: ['geocode', country, line],
      queryFn: ({ signal }: { signal: AbortSignal }) => geocodeAddressLine(line, signal, country),
      enabled,
      staleTime: Infinity,
      retry: false,
    })),
  })
}

/** Km from the user to each organization; addresses are geocoded only once the user's point is known. */
export function useDistances(orgById: Map<string, Organization>, userPoint: GeoPoint | null) {
  const addressLines = useMemo(() => addressLinesOf(orgById), [orgById])
  const geocoded = useGeocoded(addressLines, userPoint != null)
  return useMemo(() => {
    const map = new Map<string, number>()
    if (!userPoint) return map
    addressLines.forEach(({ id }, index) => {
      const point: GeoPoint | null | undefined = geocoded[index]?.data
      if (point) map.set(id, distanceKm(userPoint, point))
    })
    return map
  }, [userPoint, addressLines, geocoded])
}
