import type { Address, Service } from '@/api/types.ts'

/** Slider max before the open-ended “60+” / “200+” step. */
export const DURATION_SLIDER_MIN = 5
export const DURATION_SLIDER_MAX = 60
export const DURATION_SLIDER_STEP = 5

export const PRICE_SLIDER_MIN = 10
export const PRICE_SLIDER_MAX = 200
export const PRICE_SLIDER_STEP = 10

/**
 * Client-side sort. Name search goes to the API as `q`.
 * `distance` (nearest first) is offered only in the catalog, where the user's position is known.
 */
export type ServiceSort = 'price' | 'duration' | 'distance'

export const serviceSortOptions = [
  { value: 'price', label: 'По стоимости' },
  { value: 'duration', label: 'По длительности' },
] as const satisfies readonly { value: ServiceSort; label: string }[]

export const distanceSortOption = { value: 'distance', label: 'Ближайшие' } as const satisfies {
  value: ServiceSort
  label: string
}

/** `distance` is accepted only where the page can sort by it (`withDistance`). */
export function isServiceSort(value: string, withDistance = false): value is ServiceSort {
  return value === 'price' || value === 'duration' || (withDistance && value === 'distance')
}

/** Great-circle distance in kilometres (haversine). */
export function distanceKm(from: { lat: number; lon: number }, to: { lat: number; lon: number }): number {
  const rad = Math.PI / 180
  const dLat = (to.lat - from.lat) * rad
  const dLon = (to.lon - from.lon) * rad
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} м`
  return `${km.toLocaleString('ru-RU', { maximumFractionDigits: km < 10 ? 1 : 0 })} км`
}

/** `null` means the open end of the slider (60+ / 200+): no upper limit. */
export function parseMaxParam(value: string | null, min: number, max: number, step: number): number | null {
  if (value == null || value === '' || value === 'any') return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return null
  if (parsed > max) return null
  if (parsed < min) return min
  return Math.round(parsed / step) * step
}

export function formatDurationMax(max: number | null): string {
  if (max == null) return '60+ мин'
  return `${max} мин`
}

export function formatPriceMax(max: number | null): string {
  if (max == null) return '200+ BYN'
  return `${max} BYN`
}

/** Range input value: max+step represents the open “+” end. */
export function sliderValue(max: number | null, closedMax: number, step: number): number {
  return max == null ? closedMax + step : max
}

export function maxFromSlider(value: number, closedMax: number): number | null {
  return value > closedMax ? null : value
}

export function matchesDurationMax(service: Service, max: number | null): boolean {
  if (max == null) return true
  return service.duration_minutes <= max
}

export function matchesPriceMax(service: Service, max: number | null): boolean {
  if (max == null) return true
  return service.cost <= max
}

type DistanceOf = (service: Service) => number | null

/** Nearest first; a service with an unknown distance goes last. 0 when neither is known. */
function compareDistance(left: Service, right: Service, distance: DistanceOf): number {
  const leftKm = distance(left)
  const rightKm = distance(right)
  if (leftKm == null && rightKm == null) return 0
  if (leftKm == null) return 1
  if (rightKm == null) return -1
  return leftKm - rightKm
}

function compareFacts(left: Service, right: Service, sort: ServiceSort): number {
  if (sort === 'duration') return left.duration_minutes - right.duration_minutes
  return left.cost - right.cost
}

/** `distance` gives a service's km from the user, or `null` when unknown (sorted last). */
export function sortServices(services: readonly Service[], sort: ServiceSort, distance?: DistanceOf): Service[] {
  const nearest = sort === 'distance' ? distance : undefined
  return [...services].sort(
    (left, right) =>
      (nearest ? compareDistance(left, right, nearest) : 0) ||
      compareFacts(left, right, sort) ||
      left.name.localeCompare(right.name, 'ru'),
  )
}

export type AddressFilter = {
  city: string
  street: string
  building: string
}

export function emptyAddressFilter(): AddressFilter {
  return { city: '', street: '', building: '' }
}

function normalizeAddressPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function addressFilterActive(filter: AddressFilter): boolean {
  return (
    normalizeAddressPart(filter.city) !== '' ||
    normalizeAddressPart(filter.street) !== '' ||
    normalizeAddressPart(filter.building) !== ''
  )
}

/** Substring match on org address parts; empty filter parts are ignored. */
export function matchesAddressFilter(address: Address | null | undefined, filter: AddressFilter): boolean {
  if (!addressFilterActive(filter)) return true
  if (!address) return false
  const city = normalizeAddressPart(filter.city)
  const street = normalizeAddressPart(filter.street)
  const building = normalizeAddressPart(filter.building)
  if (city && !normalizeAddressPart(address.city ?? '').includes(city)) return false
  if (street && !normalizeAddressPart(address.street ?? '').includes(street)) return false
  if (building && !normalizeAddressPart(address.building ?? '').includes(building)) return false
  return true
}

export function findServices(
  services: readonly Service[],
  options: {
    durationMax: number | null
    priceMax: number | null
    sort: ServiceSort
    accept?: (service: Service) => boolean
    distance?: (service: Service) => number | null
  },
): Service[] {
  const accepted = services.filter((service) => {
    if (options.accept && !options.accept(service)) return false
    if (!matchesDurationMax(service, options.durationMax)) return false
    if (!matchesPriceMax(service, options.priceMax)) return false
    return true
  })
  return sortServices(accepted, options.sort, options.distance)
}

export function filterIsActive(
  durationMax: number | null,
  priceMax: number | null,
  sort: ServiceSort,
  address: AddressFilter = emptyAddressFilter(),
): boolean {
  return durationMax != null || priceMax != null || sort !== 'price' || addressFilterActive(address)
}
