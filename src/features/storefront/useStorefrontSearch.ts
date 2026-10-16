import { useEffect, useState } from 'react'
import { useSearchParams, type SetURLSearchParams } from 'react-router'
import {
  DURATION_SLIDER_MAX,
  DURATION_SLIDER_MIN,
  DURATION_SLIDER_STEP,
  PRICE_SLIDER_MAX,
  PRICE_SLIDER_MIN,
  PRICE_SLIDER_STEP,
  isServiceSort,
  parseMaxParam,
  type ServiceSort,
} from '@/features/storefront/serviceFind.ts'

const QUERY_DEBOUNCE_MS = 300

type FilterPatch = {
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
}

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

function setOrDelete(params: URLSearchParams, key: string, value: string | null) {
  if (value === null) params.delete(key)
  else params.set(key, value)
}

function withFilters(current: URLSearchParams, patch: FilterPatch): URLSearchParams {
  const updated = new URLSearchParams(current)
  setOrDelete(updated, 'duration', patch.durationMax == null ? null : String(patch.durationMax))
  setOrDelete(updated, 'price', patch.priceMax == null ? null : String(patch.priceMax))
  setOrDelete(updated, 'sort', patch.sort === 'price' ? null : patch.sort)
  return updated
}

/** Writes the typed query into the URL once the user stops typing. */
function useQuerySync(draft: string, q: string, setParams: SetURLSearchParams) {
  useEffect(() => {
    const next = draft.trim()
    if (next === q) return
    const update = (current: URLSearchParams) => {
      const updated = new URLSearchParams(current)
      setOrDelete(updated, 'q', next || null)
      return updated
    }
    const timer = window.setTimeout(() => setParams(update, { replace: true }), QUERY_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [draft, q, setParams])
}

/** The search box and the filters of the storefront, kept in the URL. */
export function useStorefrontSearch() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const [draft, setDraft] = useState(q)
  useEffect(() => {
    setDraft(q)
  }, [q])
  useQuerySync(draft, q, setParams)
  const applyFilters = (patch: FilterPatch) => setParams((current) => withFilters(current, patch), { replace: true })
  const filters = { durationMax: readDurationMax(params), priceMax: readPriceMax(params), sort: readSort(params) }
  return { q, draft, setDraft, filters, applyFilters }
}
