import { request } from '@/api/http.ts'
import type { Page, PageQuery, RequestOptions } from '@/api/http.ts'
import type {
  Booking,
  BookingCancelRequest,
  BookingCreateRequest,
  BookingCreated,
  BookingStatus,
  PaymentBreakdown,
  PaymentType,
  Review,
  ReviewRequest,
} from '@/api/types.ts'

export type BookingListQuery = PageQuery & {
  status?: readonly BookingStatus[]
  personnel_id?: string
  customer_id?: string
  from?: string
  to?: string
}

export function getBookingQuote(
  query: { service_amount: string; scenario?: PaymentType; currency?: string },
  options?: RequestOptions,
): Promise<PaymentBreakdown> {
  return request<PaymentBreakdown>('GET', '/bookings/quote', {
    ...options,
    query: {
      service_amount: query.service_amount,
      scenario: query.scenario,
      currency: query.currency,
    },
  })
}

export function createBooking(body: BookingCreateRequest, options?: RequestOptions): Promise<BookingCreated> {
  return request<BookingCreated>('POST', '/bookings', { ...options, body })
}

export function listBookings(query: BookingListQuery = {}, options?: RequestOptions): Promise<Page<Booking>> {
  return request<Page<Booking>>('GET', '/bookings', {
    ...options,
    query: {
      status: query.status,
      personnel_id: query.personnel_id,
      customer_id: query.customer_id,
      from: query.from,
      to: query.to,
      cursor: query.cursor,
      limit: query.limit,
    },
  })
}

export function getBooking(id: string, options?: RequestOptions): Promise<Booking> {
  return request<Booking>('GET', `/bookings/${encodeURIComponent(id)}`, options)
}

export function reviewBooking(
  id: string,
  body: ReviewRequest,
  options?: RequestOptions,
): Promise<Review> {
  return request<Review>('POST', `/bookings/${encodeURIComponent(id)}/review`, { ...options, body })
}

export function transitionBooking(
  id: string,
  status: BookingStatus,
  options?: RequestOptions,
): Promise<Booking> {
  return request<Booking>('POST', `/bookings/${encodeURIComponent(id)}/status/${encodeURIComponent(status)}`, options)
}

export function cancelBooking(
  id: string,
  body: BookingCancelRequest = {},
  options?: RequestOptions,
): Promise<Booking> {
  const payload = body.reason === undefined ? undefined : { reason: body.reason }
  return request<Booking>('POST', `/bookings/${encodeURIComponent(id)}/cancel`, {
    ...options,
    body: payload,
  })
}

/** `start` is sent as a query parameter, which the API accepts. */
export function rescheduleBooking(id: string, start: string, options?: RequestOptions): Promise<Booking> {
  return request<Booking>('POST', `/bookings/${encodeURIComponent(id)}/reschedule`, {
    ...options,
    query: { start },
  })
}

export function deleteBooking(id: string, options?: RequestOptions): Promise<void> {
  return request<void>('DELETE', `/bookings/${encodeURIComponent(id)}`, options)
}

export function hideReview(id: string, options?: RequestOptions): Promise<Review> {
  return request<Review>('POST', `/reviews/${encodeURIComponent(id)}/hide`, options)
}
