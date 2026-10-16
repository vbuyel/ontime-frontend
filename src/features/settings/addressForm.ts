import { z } from 'zod'
import type { Address } from '@/api/types.ts'

export type AddressValues = {
  country: string
  city: string
  street: string
  building: string
}

const COUNTRY = /^[A-Z]{2}$/

export function emptyAddressValues(): AddressValues {
  return {
    country: 'BY',
    city: '',
    street: '',
    building: '',
  }
}

export function addressValuesFrom(address: Address | null | undefined): AddressValues {
  if (!address) return emptyAddressValues()
  return {
    country: address.country || 'BY',
    city: address.city ?? '',
    street: address.street ?? '',
    building: address.building ?? '',
  }
}

function blank(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

/** True when the user filled any location part (country alone does not count). */
export function hasAddressParts(values: AddressValues): boolean {
  return values.city.trim() !== '' || values.street.trim() !== '' || values.building.trim() !== ''
}

export function isAddress(value: unknown): value is Address {
  if (typeof value !== 'object' || value === null) return false
  const row = value as Record<string, unknown>
  if (typeof row.country !== 'string' || !COUNTRY.test(row.country)) return false
  if (row.formatted !== undefined && typeof row.formatted !== 'string') return false
  for (const key of ['region', 'city', 'street', 'building', 'apartment', 'postal_code'] as const) {
    const part = row[key]
    if (part == null) continue
    if (typeof part !== 'string') return false
  }
  return true
}

function samePart(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? null) === (b ?? null)
}

/** Compare the fields we edit in the UI (country, city, street, building). */
export function addressesEqual(a: Address | null | undefined, b: Address | null | undefined): boolean {
  if (a == null && b == null) return true
  if (a == null || b == null) return false
  return (
    a.country === b.country &&
    samePart(a.city, b.city) &&
    samePart(a.street, b.street) &&
    samePart(a.building, b.building)
  )
}

/** Build API address from form values, or `undefined` when the form is empty. */
export function buildAddress(values: AddressValues): Address | undefined {
  if (!hasAddressParts(values)) return undefined
  return {
    country: values.country.trim().toUpperCase(),
    region: null,
    city: blank(values.city),
    street: blank(values.street),
    building: blank(values.building),
    apartment: null,
    postal_code: null,
  }
}

/**
 * Settings patch: `undefined` = no change, `null` = clear, object = set.
 * `formatted` is omitted so the server builds it.
 */
export function addressPatch(
  current: Address | null | undefined,
  values: AddressValues,
): Address | null | undefined {
  const next = buildAddress(values)
  if (next === undefined) {
    return current ? null : undefined
  }
  if (addressesEqual(current, next)) return undefined
  return next
}

/**
 * Catalog / display / map-search line.
 * Prefer the server's ``formatted`` (street, building, city) — never prefix ISO codes like
 * ``BY``, which confuse geocoders and Yandex text search.
 */
export function formatAddressLine(address: Address | null | undefined): string | null {
  if (!address) return null
  const formatted = address.formatted?.trim()
  if (formatted) return formatted
  const parts = [address.street, address.building, address.city, address.region]
    .map((part) => part?.trim() || '')
    .filter((part) => part !== '')
  return parts.length > 0 ? parts.join(', ') : null
}

export type GeoPoint = {
  lon: number
  lat: number
}

/** Full Yandex Maps search for the address. */
export function yandexMapsSearchUrl(addressLine: string, point?: GeoPoint | null): string {
  if (point) {
    return `https://yandex.ru/maps/?pt=${point.lon},${point.lat}&z=17&l=map&text=${encodeURIComponent(addressLine)}`
  }
  return `https://yandex.ru/maps/?text=${encodeURIComponent(addressLine)}`
}

/**
 * Embedded Yandex map-widget. With coordinates, `pt` places a red pin at the org.
 * Without coordinates, falls back to address search (Yandex's own geocoder).
 */
export function yandexMapsWidgetUrl(addressLine: string, point?: GeoPoint | null): string {
  if (point) {
    const coords = `${point.lon},${point.lat}`
    return `https://yandex.ru/map-widget/v1/?ll=${coords}&pt=${coords},pm2rdm&z=17&l=map`
  }
  return `https://yandex.ru/map-widget/v1/?text=${encodeURIComponent(addressLine)}&z=17`
}

const geoCache = new Map<string, GeoPoint | null>()
const geoInflight = new Map<string, Promise<GeoPoint | null>>()

type NominatimHit = { lat?: string; lon?: string }

function cacheKey(query: string, countryCode: string | null | undefined): string {
  const country = countryCode?.trim().toUpperCase() || ''
  return country ? `${country}|${query}` : query
}

/** The point in a Nominatim answer, or null when it holds no usable coordinates. */
function pointFrom(hits: NominatimHit[]): GeoPoint | null {
  const hit = hits[0]
  if (!hit) return null
  const lon = Number(hit.lon)
  const lat = Number(hit.lat)
  return Number.isFinite(lon) && Number.isFinite(lat) ? { lon, lat } : null
}

/**
 * One Nominatim lookup (no API key). ``countryCode`` (ISO alpha-2) biases the search so
 * e.g. ``Немига, 5, Минск`` resolves in Belarus instead of a random OSM match.
 */
async function lookup(query: string, countryCode: string | null | undefined): Promise<GeoPoint | null> {
  const key = cacheKey(query, countryCode)
  const params = new URLSearchParams({
    q: query,
    format: 'json',
    limit: '1',
    addressdetails: '0',
  })
  const country = countryCode?.trim().toLowerCase()
  if (country) params.set('countrycodes', country)
  let point: GeoPoint | null = null
  try {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      headers: { Accept: 'application/json' },
    })
    if (response.ok) point = pointFrom((await response.json()) as NominatimHit[])
  } catch {
    point = null
  }
  geoCache.set(key, point)
  geoInflight.delete(key)
  return point
}

/** The shared lookup for an address; an aborted caller gets null without cancelling it. */
function waitFor(pending: Promise<GeoPoint | null>, signal?: AbortSignal): Promise<GeoPoint | null> {
  return new Promise((resolve, reject) => {
    const onAbort = () => resolve(null)
    signal?.addEventListener('abort', onAbort, { once: true })
    pending.then(
      (point) => {
        signal?.removeEventListener('abort', onAbort)
        resolve(signal?.aborted ? null : point)
      },
      (error) => {
        signal?.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}

/** Resolve lon/lat for an address line (Nominatim / OSM). Cached by country + line. */
export async function geocodeAddressLine(
  addressLine: string,
  signal?: AbortSignal,
  countryCode?: string | null,
): Promise<GeoPoint | null> {
  const query = addressLine.trim()
  if (!query) return null
  const key = cacheKey(query, countryCode)
  if (geoCache.has(key)) return geoCache.get(key) ?? null
  let pending = geoInflight.get(key)
  if (!pending) {
    pending = lookup(query, countryCode)
    geoInflight.set(key, pending)
  }
  if (signal?.aborted) return null
  return waitFor(pending, signal)
}

/** Geocode from a structured organization address (preferred over a bare string). */
export async function geocodeAddress(
  address: Address | null | undefined,
  signal?: AbortSignal,
): Promise<GeoPoint | null> {
  const line = formatAddressLine(address)
  if (!line) return null
  return geocodeAddressLine(line, signal, address?.country)
}


export const addressFieldsObject = z.object({
  country: z.string().max(2, 'Код страны — 2 латинские буквы'),
  city: z.string().max(120, 'Город не длиннее 120 символов'),
  street: z.string().max(200, 'Улица не длиннее 200 символов'),
  building: z.string().max(40, 'Дом не длиннее 40 символов'),
})

export function refineAddressFields(values: AddressValues, ctx: z.RefinementCtx) {
  if (!hasAddressParts(values)) return
  const country = values.country.trim().toUpperCase()
  if (!COUNTRY.test(country)) {
    ctx.addIssue({
      code: 'custom',
      path: ['country'],
      message: 'Укажите код страны (например BY)',
    })
  }
}

export const addressFieldsSchema = addressFieldsObject.superRefine(refineAddressFields)

/** Map nested API validation paths onto flat form fields. */
export const addressFieldAliases: Record<string, string> = {
  'address.country': 'country',
  'address.city': 'city',
  'address.street': 'street',
  'address.building': 'building',
  'address.formatted': 'street',
}
