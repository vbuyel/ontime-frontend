import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { Booking } from '@/api/types.ts'
import { finishOpensAt, reviewClosesAt } from '@/features/visits/actions.ts'
import { readRememberedReview, type RememberedReview } from '@/features/visits/reviewMemory.ts'

/** The current time, re-read just after `deadline` passes. */
function useNow(deadline: number | null): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (deadline === null || deadline <= Date.now()) return
    const timer = window.setTimeout(() => setNow(Date.now()), deadline - Date.now() + 20)
    return () => window.clearTimeout(timer)
  }, [deadline, now])
  return now
}

/** The current time, refreshed when the next of the visit's deadlines passes so buttons appear or vanish. */
export function useVisitClock(booking: Booking): number {
  const confirmAt = booking.held_until ? Date.parse(booking.held_until) : null
  const upcoming = [confirmAt, reviewClosesAt(booking.end), finishOpensAt(booking)].filter(
    (value): value is number => value !== null && !Number.isNaN(value) && value > Date.now(),
  )
  return useNow(upcoming.length > 0 ? Math.min(...upcoming) : null)
}

/** The review left from this browser (or another tab of it) for the booking. */
export function useRememberedReview(bookingId: string): RememberedReview | null {
  const queryClient = useQueryClient()
  const review = useQuery({
    queryKey: ['booking-review', bookingId],
    queryFn: () => readRememberedReview(bookingId),
    initialData: () => readRememberedReview(bookingId),
    staleTime: Infinity,
  })
  useEffect(() => {
    const key = `ontime.review.${bookingId}`
    function onStorage(event: StorageEvent) {
      if (event.key !== key) return
      queryClient.setQueryData(['booking-review', bookingId], readRememberedReview(bookingId))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [bookingId, queryClient])
  return review.data ?? null
}
