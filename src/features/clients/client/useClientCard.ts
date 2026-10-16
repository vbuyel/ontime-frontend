import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { bookingsApi } from '@/api/bookings.ts'
import type { Customer } from '@/api/types.ts'
import { visitBlocksRemoval } from '@/features/clients/form.ts'
import { usePageReturn } from '@/ui/usePageReturn.ts'

const pageLimit = 50

/** The current time, re-read when the page becomes visible again. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  usePageReturn(() => setNow(Date.now()))
  return now
}

function useClientVisits(customerId: string) {
  return useInfiniteQuery({
    queryKey: ['bookings', 'customer', customerId],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      bookingsApi.list({ customer_id: customerId, cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

export type ClientVisitsQuery = ReturnType<typeof useClientVisits>

/** The client's visits and whether one of them (or the server) forbids removing the client. */
export function useClientCard(customer: Customer) {
  const now = useNow()
  const visits = useClientVisits(customer.id)
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [refused, setRefused] = useState(false)
  const items = visits.data?.pages.flatMap((page) => page.items) ?? []
  const activeShown = visits.isSuccess && items.some((booking) => visitBlocksRemoval(booking, now))
  function refuse() {
    setConfirmDelete(false)
    setRefused(true)
  }
  const removalClosed = activeShown || refused
  return { visits, removalClosed, editing, setEditing, confirmDelete, setConfirmDelete, refuse }
}

export type ClientCardState = ReturnType<typeof useClientCard>
