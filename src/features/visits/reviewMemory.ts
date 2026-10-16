import type { Review, ReviewStatus } from '@/api/types.ts'

/**
 * `GET /bookings/{id}` does not include the review, and the public list has no `booking_id`.
 * The id from `POST /bookings/{id}/review` is kept in this browser so a second review is not
 * sent and an admin can hide that review from the visit card.
 */
export type RememberedReview = {
  id: string | null
  booking_id: string
  personnel_id: string
  rating: number
  comment: string | null
  status: ReviewStatus
  created_at: string
}

function storageKey(bookingId: string): string {
  return `ontime.review.${bookingId}`
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback
}

/** A stored review with every field checked; unknown values fall back to safe defaults. */
function reviewFrom(value: Record<string, unknown>, bookingId: string): RememberedReview {
  return {
    id: typeof value.id === 'string' && value.id !== '' ? value.id : null,
    booking_id: bookingId,
    personnel_id: text(value.personnel_id, ''),
    rating: typeof value.rating === 'number' ? value.rating : 0,
    comment: typeof value.comment === 'string' ? value.comment : null,
    status: value.status === 'hidden' ? 'hidden' : 'published',
    created_at: text(value.created_at, ''),
  }
}

export function readRememberedReview(bookingId: string): RememberedReview | null {
  const raw = storage()?.getItem(storageKey(bookingId))
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as unknown
    if (!isRecord(value) || value.booking_id !== bookingId) return null
    return reviewFrom(value, bookingId)
  } catch {
    return null
  }
}

export function rememberReview(review: Review): void {
  try {
    storage()?.setItem(storageKey(review.booking_id), JSON.stringify(review))
  } catch {
    // The card still updates in memory for this visit.
  }
}

/** A 409 means a review already exists, even when this browser never saw its id. */
export function rememberReviewExists(bookingId: string): void {
  if (readRememberedReview(bookingId)) return
  const marker: RememberedReview = {
    id: null,
    booking_id: bookingId,
    personnel_id: '',
    rating: 0,
    comment: null,
    status: 'published',
    created_at: '',
  }
  try {
    storage()?.setItem(storageKey(bookingId), JSON.stringify(marker))
  } catch {
    // A failed write still hides the button for this page view via the query cache.
  }
}
