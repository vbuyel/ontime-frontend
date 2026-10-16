import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  DURATION_SLIDER_MAX,
  DURATION_SLIDER_MIN,
  DURATION_SLIDER_STEP,
  PRICE_SLIDER_MAX,
  PRICE_SLIDER_MIN,
  PRICE_SLIDER_STEP,
  isServiceSort,
  parseMaxParam,
  type AddressFilter,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'
import type { ServiceFindFilters } from '@/features/storefront/ServiceFindBar.tsx'

function readSort(params: URLSearchParams): ServiceSort {
  const value = params.get('sort') ?? ''
  return isServiceSort(value, true) ? value : 'price'
}

function readAddressFilter(params: URLSearchParams): AddressFilter {
  const part = (key: 'city' | 'street' | 'building') => params.get(key)?.trim() ?? ''
  return { city: part('city'), street: part('street'), building: part('building') }
}

/** Search and filters live in the address so a catalog view can be shared. */
function readFilters(params: URLSearchParams) {
  return {
    q: params.get('q')?.trim() ?? '',
    durationMax: parseMaxParam(params.get('duration'), DURATION_SLIDER_MIN, DURATION_SLIDER_MAX, DURATION_SLIDER_STEP),
    priceMax: parseMaxParam(params.get('price'), PRICE_SLIDER_MIN, PRICE_SLIDER_MAX, PRICE_SLIDER_STEP),
    sort: readSort(params),
    address: readAddressFilter(params),
  }
}

export type CatalogFilters = ReturnType<typeof readFilters>

function setOrDelete(params: URLSearchParams, key: string, value: string | null) {
  if (value) params.set(key, value)
  else params.delete(key)
}

/** The address with the applied filters; defaults (no limit, price sort, empty address) are left out. */
function withFilters(current: URLSearchParams, patch: ServiceFindFilters): URLSearchParams {
  const updated = new URLSearchParams(current)
  setOrDelete(updated, 'duration', patch.durationMax == null ? null : String(patch.durationMax))
  setOrDelete(updated, 'price', patch.priceMax == null ? null : String(patch.priceMax))
  setOrDelete(updated, 'sort', patch.sort === 'price' ? null : patch.sort)
  setOrDelete(updated, 'city', patch.city)
  setOrDelete(updated, 'street', patch.street)
  setOrDelete(updated, 'building', patch.building)
  return updated
}

/** The typed search goes into the address 300 ms after typing stops. */
function useSearchDraft(q: string) {
  const [, setParams] = useSearchParams()
  const [draft, setDraft] = useState(q)
  useEffect(() => setDraft(q), [q])
  useEffect(() => {
    const next = draft.trim()
    if (next === q) return
    const timer = window.setTimeout(() => {
      setParams((current) => withQuery(current, next), { replace: true })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draft, q, setParams])
  return { draft, setDraft }
}

function withQuery(current: URLSearchParams, q: string): URLSearchParams {
  const updated = new URLSearchParams(current)
  setOrDelete(updated, 'q', q)
  return updated
}

export function useCatalogParams() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const search = useSearchDraft(filters.q)
  const applyFilters = (patch: ServiceFindFilters) => {
    setParams((current) => withFilters(current, patch), { replace: true })
  }
  return { filters, ...search, applyFilters }
}
