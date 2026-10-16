import type { InfiniteData, QueryClient } from '@tanstack/react-query'
import type { Page } from '@/api/http.ts'
import { bookingsApi } from '@/api/bookings.ts'
import type { Booking, BookingStatus, Review } from '@/api/types.ts'
import { rememberReview } from '@/features/visits/reviewMemory.ts'

function isBookingPages(value: unknown): value is InfiniteData<Page<Booking>> {
  return typeof value === 'object' && value !== null && 'pages' in value && Array.isArray(value.pages)
}

function withBooking(pages: InfiniteData<Page<Booking>>, booking: Booking): InfiniteData<Page<Booking>> {
  return {
    ...pages,
    pages: pages.pages.map((page) => ({
      ...page,
      items: page.items.map((item) => (item.id === booking.id ? { ...item, ...booking } : item)),
    })),
  }
}

/** Puts a changed booking into its own cache entry and every loaded list, then refreshes the lists. */
export function publishBooking(queryClient: QueryClient, booking: Booking) {
  queryClient.setQueryData(['booking', booking.id], booking)
  queryClient.setQueriesData({ queryKey: ['bookings'] }, (current) => {
    return isBookingPages(current) ? withBooking(current, booking) : current
  })
  void queryClient.invalidateQueries({ queryKey: ['bookings'] })
}

/** Remembers a review on this device and refreshes the master's public rating. */
export function publishReview(queryClient: QueryClient, review: Review) {
  rememberReview(review)
  queryClient.setQueryData(['booking-review', review.booking_id], review)
  if (review.personnel_id === '') return
  void queryClient.invalidateQueries({ queryKey: ['personnel', review.personnel_id] })
  void queryClient.invalidateQueries({ queryKey: ['storefront', 'master', review.personnel_id] })
  void queryClient.invalidateQueries({ queryKey: ['storefront', 'reviews', review.personnel_id] })
}

/**
 * Moves the visit to `status` and publishes the result; on failure the visit and the lists
 * are reloaded (the server may know better) and the error is passed on.
 */
export async function transitionBooking(queryClient: QueryClient, booking: Booking, status: BookingStatus) {
  try {
    const updated = await bookingsApi.transition(booking.id, status, { auth: true })
    publishBooking(queryClient, updated)
    return updated
  } catch (error) {
    void queryClient.invalidateQueries({ queryKey: ['booking', booking.id] })
    void queryClient.invalidateQueries({ queryKey: ['bookings'] })
    throw error
  }
}
