import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { checkedPageItems } from '@/api/pages.ts'
import { servicesApi } from '@/api/services.ts'
import type { Service } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { loadOrganizationPersonnel, serviceListError } from '@/features/manage/serviceForm.ts'
import { findServices, type ServiceSort } from '@/features/storefront/serviceFind.ts'
import { useDebounced } from '@/ui/useDebounced.ts'

const pageLimit = 50

type Filters = { durationMax: number | null; priceMax: number | null; sort: ServiceSort }

function useServiceList(organizationId: string, q: string, onlyActive: boolean) {
  return useInfiniteQuery({
    queryKey: ['services', 'manage', q, onlyActive],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const active = onlyActive || undefined
      const filter = { organization_id: organizationId || undefined, q: q || undefined, active }
      return servicesApi.list({ ...filter, cursor: pageParam, limit: pageLimit }, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

/** Search (debounced), the active-only switch and the price list filters. */
function useServiceSearch(organizationId: string) {
  const [draft, setDraft] = useState('')
  const [onlyActive, setOnlyActive] = useState(true)
  const [filters, setFilters] = useState<Filters>({ durationMax: null, priceMax: null, sort: 'price' })
  const debounced = useDebounced(draft)
  const q = debounced.trim()
  const services = useServiceList(organizationId, q, onlyActive)
  const waiting = draft.trim() !== q
  return { draft, setDraft, onlyActive, setOnlyActive, filters, setFilters, q, waiting, services }
}

/** The masters, to show and choose who does each service. */
function usePeople() {
  const personnel = useQuery({
    queryKey: ['personnel', 'organization', 'all'],
    retry: false,
    queryFn: ({ signal }) => loadOrganizationPersonnel(signal),
  })
  const error = personnel.isError ? serviceListError(personnel.error, 'Не удалось загрузить мастеров') : null
  return { personnel, people: personnel.data ?? [], error }
}

/** Which dialog is open: a new service, editing one, or deleting one. */
function useDialogs() {
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [removing, setRemoving] = useState<Service | null>(null)
  return { creating, setCreating, editing, setEditing, removing, setRemoving }
}

export function useServicesPage() {
  const organizationId = useAuth().user?.organization_id ?? ''
  const search = useServiceSearch(organizationId)
  const raw = checkedPageItems(search.services)
  const items = raw === null ? null : findServices(raw, search.filters)
  const loadedEmpty = !search.waiting && search.services.isSuccess && items !== null && items.length === 0
  const { durationMax, priceMax } = search.filters
  const filtered = Boolean(search.q) || durationMax != null || priceMax != null
  return { organizationId, search, items, loadedEmpty, filtered, people: usePeople(), dialogs: useDialogs() }
}

export type ServicesPageState = ReturnType<typeof useServicesPage>
