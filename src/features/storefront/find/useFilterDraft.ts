import { useState } from 'react'
import type { ServiceFindFilters } from '@/features/storefront/ServiceFindBar.tsx'
import { emptyAddressFilter, type AddressFilter, type ServiceSort } from '@/features/storefront/serviceFind.ts'

type Applied = {
  durationMax: number | null
  priceMax: number | null
  sort: ServiceSort
  address: AddressFilter
  addressFilters: boolean
  onApply: (filters: ServiceFindFilters) => void
}

type Draft = {
  duration: number | null
  price: number | null
  sort: ServiceSort
  address: AddressFilter
}

export type FilterDraft = {
  values: Draft
  patch: (change: Partial<Draft>) => void
}

function draftOf(applied: Applied): Draft {
  return { duration: applied.durationMax, price: applied.priceMax, sort: applied.sort, address: applied.address }
}

function cleared(): Draft {
  return { duration: null, price: null, sort: 'price', address: emptyAddressFilter() }
}

function trimmed(address: AddressFilter, enabled: boolean): AddressFilter {
  if (!enabled) return emptyAddressFilter()
  return { city: address.city.trim(), street: address.street.trim(), building: address.building.trim() }
}

/** The filter dialog's own copy of the filters: edited freely, applied or reset as a whole. */
export function useFilterDraft(applied: Applied) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState(() => draftOf(applied))
  function openFilters() {
    setValues(draftOf(applied))
    setOpen(true)
  }
  function applyFilters() {
    const { duration, price, sort, address } = values
    applied.onApply({ durationMax: duration, priceMax: price, sort, ...trimmed(address, applied.addressFilters) })
    setOpen(false)
  }
  const patch = (change: Partial<Draft>) => setValues((current) => ({ ...current, ...change }))
  const draft: FilterDraft = { values, patch }
  return { open, setOpen, openFilters, applyFilters, resetFilters: () => setValues(cleared()), draft }
}
