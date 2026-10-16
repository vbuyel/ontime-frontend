import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { customersApi } from '@/api/customers.ts'
import { customerSearch } from '@/features/booking/query.ts'
import { useDebounced } from '@/ui/useDebounced.ts'

const pageLimit = 50

function useCustomers(search: ReturnType<typeof customerSearch>) {
  return useInfiniteQuery({
    queryKey: ['customers', search?.phone ?? '', search?.q ?? ''],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const filter = { phone: search?.phone, q: search?.q, cursor: pageParam, limit: pageLimit }
      return customersApi.list(filter, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

export type CustomersQuery = ReturnType<typeof useCustomers>

/** The search box (debounced) and its results; a typed phone is offered to the new-client form. */
export function useClientSearch() {
  const [draft, setDraft] = useState('')
  const debounced = useDebounced(draft)
  const waiting = draft.trim() !== debounced.trim()
  const customers = useCustomers(customerSearch(debounced))
  const items = customers.data?.pages.flatMap((page) => page.items) ?? []
  const loadedEmpty = !waiting && customers.isSuccess && items.length === 0
  const typedPhone = Boolean(customerSearch(draft)?.phone)
  return { draft, setDraft, waiting, customers, items, loadedEmpty, typedPhone }
}

export type ClientSearch = ReturnType<typeof useClientSearch>
