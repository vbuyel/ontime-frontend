import type { Booking, BookingStatus, Role } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'

const reviewWindowMs = 2 * 24 * 60 * 60 * 1000

export function confirmationOpen(heldUntil: string | null, now: number): boolean {
  if (!heldUntil) return true
  const end = Date.parse(heldUntil)
  if (Number.isNaN(end)) return false
  return end > now
}

/** The API accepts a review while the visit is completed and its end is at most two days ago. */
export function reviewStillAllowed(end: string, now: number): boolean {
  const ended = Date.parse(end)
  if (Number.isNaN(ended)) return false
  return now <= ended + reviewWindowMs
}

export function reviewClosesAt(end: string): number | null {
  const ended = Date.parse(end)
  if (Number.isNaN(ended)) return null
  return ended + reviewWindowMs
}

export function canChangeVisit(role: Role | undefined, status: BookingStatus): boolean {
  return can(role, 'changeVisits') && (status === 'held' || status === 'confirmed')
}

export function canConfirmVisit(role: Role | undefined, booking: Booking, now: number): boolean {
  return can(role, 'confirmVisits') && booking.status === 'held' && confirmationOpen(booking.held_until, now)
}

export function isOwnStaffVisit(personnelId: string | null | undefined, booking: Booking): boolean {
  return Boolean(personnelId) && booking.personnel_id === personnelId
}

/** Staff on their own confirmed visit, or an admin on any confirmed visit of the organization, after the start. */
export function canFinishVisit(
  role: Role | undefined,
  booking: Booking,
  personnelId: string | null | undefined,
  now: number,
): boolean {
  if (booking.status !== 'confirmed') return false
  const start = Date.parse(booking.start)
  if (Number.isNaN(start) || start > now) return false
  return mayFinishVisit(role, booking, personnelId)
}

/** Who finishes a visit at all: an admin any visit, a master only their own. */
export function mayFinishVisit(
  role: Role | undefined,
  booking: Booking,
  personnelId: string | null | undefined,
): boolean {
  if (!can(role, 'finishVisits')) return false
  return !can(role, 'actForOwnMasterOnly') || isOwnStaffVisit(personnelId, booking)
}

export function finishOpensAt(booking: Booking): number | null {
  if (booking.status !== 'confirmed') return null
  const start = Date.parse(booking.start)
  return Number.isNaN(start) ? null : start
}

export function isExpiredHold(booking: Booking): boolean {
  return (
    booking.status === 'expired' ||
    (booking.status === 'cancelled' && booking.cancellation_reason === 'confirmation_timeout')
  )
}

export function sameInstant(left: string, right: string): boolean {
  const a = Date.parse(left)
  const b = Date.parse(right)
  return !Number.isNaN(a) && a === b
}

export function confirmResultText(booking: Booking): string | null {
  if (booking.status === 'confirmed') return null
  if (booking.cancellation_reason === 'payment_failed') return 'Нет средств — запись отменена.'
  if (booking.cancellation_reason === 'confirmation_timeout') {
    return 'Срок подтверждения вышел. Запись не подтверждена.'
  }
  if (booking.status === 'cancelled') return 'Запись отменена и не подтверждена.'
  if (booking.status === 'held') return 'Списание ещё не завершено. Запись не подтверждена.'
  return 'Запись не подтверждена.'
}
