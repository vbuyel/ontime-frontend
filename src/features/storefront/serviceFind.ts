import type { Address, Service } from '@/api/types.ts'

/** Slider max before the open-ended “60+” / “200+” step. */
export const DURATION_SLIDER_MIN = 5
export const DURATION_SLIDER_MAX = 60
export const DURATION_SLIDER_STEP = 5

export const PRICE_SLIDER_MIN = 10
export const PRICE_SLIDER_MAX = 200
export const PRICE_SLIDER_STEP = 10

/** Client-side sort. Name search goes to the API as `q`. */
export type ServiceSort = 'price' | 'duration'

export const serviceSortOptions = [
  { value: 'price', label: 'По стоимости' },
  { value: 'duration', label: 'По длительности' },
] as const satisfies readonly { value: ServiceSort; label: string }[]

export function isServiceSort(value: string): value is ServiceSort {
  return value === 'price' || value === 'duration'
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

export function sortServices(services: readonly Service[], sort: ServiceSort): Service[] {
  const items = [...services]
  items.sort((left, right) => {
    if (sort === 'duration') {
      const byDuration = left.duration_minutes - right.duration_minutes
      if (byDuration !== 0) return byDuration
    } else {
      const byPrice = left.cost - right.cost
      if (byPrice !== 0) return byPrice
    }
    return left.name.localeCompare(right.name, 'ru')
  })
  return items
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
  },
): Service[] {
  const accepted = services.filter((service) => {
    if (options.accept && !options.accept(service)) return false
    if (!matchesDurationMax(service, options.durationMax)) return false
    if (!matchesPriceMax(service, options.priceMax)) return false
    return true
  })
  return sortServices(accepted, options.sort)
}

export function filterIsActive(
  durationMax: number | null,
  priceMax: number | null,
  sort: ServiceSort,
  address: AddressFilter = emptyAddressFilter(),
): boolean {
  return durationMax != null || priceMax != null || sort !== 'price' || addressFilterActive(address)
}
