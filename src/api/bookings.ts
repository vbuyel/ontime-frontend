import { ApiResource } from '@/api/base/ApiResource.ts'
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

/** Bookings have no PATCH endpoint, so this is not a `CrudResource`. */
export class BookingsApi extends ApiResource {
  protected readonly basePath = '/bookings'

  quote(
    query: { service_amount: string; scenario?: PaymentType; currency?: string },
    options?: RequestOptions,
  ): Promise<PaymentBreakdown> {
    return this.get<PaymentBreakdown>(this.path('quote'), options, {
      service_amount: query.service_amount,
      scenario: query.scenario,
      currency: query.currency,
    })
  }

  create(body: BookingCreateRequest, options?: RequestOptions): Promise<BookingCreated> {
    return this.post<BookingCreated>(this.path(), body, options)
  }

  list(query: BookingListQuery = {}, options?: RequestOptions): Promise<Page<Booking>> {
    return this.get<Page<Booking>>(this.path(), options, {
      status: query.status,
      personnel_id: query.personnel_id,
      customer_id: query.customer_id,
      from: query.from,
      to: query.to,
      cursor: query.cursor,
      limit: query.limit,
    })
  }

  getById(id: string, options?: RequestOptions): Promise<Booking> {
    return this.get<Booking>(this.path(id), options)
  }

  review(id: string, body: ReviewRequest, options?: RequestOptions): Promise<Review> {
    return this.post<Review>(this.path(id, 'review'), body, options)
  }

  transition(id: string, status: BookingStatus, options?: RequestOptions): Promise<Booking> {
    return this.post<Booking>(this.path(id, 'status', status), undefined, options)
  }

  cancel(id: string, body: BookingCancelRequest = {}, options?: RequestOptions): Promise<Booking> {
    const payload = body.reason === undefined ? undefined : { reason: body.reason }
    return this.post<Booking>(this.path(id, 'cancel'), payload, options)
  }

  /** `start` is sent as a query parameter, which the API accepts. */
  reschedule(id: string, start: string, options?: RequestOptions): Promise<Booking> {
    return this.send<Booking>('POST', this.path(id, 'reschedule'), { ...options, query: { start } })
  }

  remove(id: string, options?: RequestOptions): Promise<void> {
    return this.delete(this.path(id), options)
  }
}

export class ReviewsApi extends ApiResource {
  protected readonly basePath = '/reviews'

  hide(id: string, options?: RequestOptions): Promise<Review> {
    return this.post<Review>(this.path(id, 'hide'), undefined, options)
  }
}

export const bookingsApi = new BookingsApi()
export const reviewsApi = new ReviewsApi()
