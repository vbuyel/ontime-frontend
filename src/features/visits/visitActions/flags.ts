import type { Booking, Role, User } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'
import {
  canChangeVisit,
  canConfirmVisit,
  canFinishVisit,
  finishOpensAt,
  isExpiredHold,
  mayFinishVisit,
  reviewStillAllowed,
} from '@/features/visits/actions.ts'
import type { RememberedReview } from '@/features/visits/reviewMemory.ts'

export type ActionFlags = {
  movable: boolean
  confirm: boolean
  review: boolean
  hide: boolean
  again: boolean
  reviewedNote: boolean
  finish: boolean
  finishLater: boolean
}

type FlagInput = {
  role: Role
  user: User | null
  booking: Booking
  remembered: RememberedReview | null
  now: number
}

/** Which actions this person has on the visit right now. */
export function actionFlags({ role, user, booking, remembered, now }: FlagInput): ActionFlags {
  const own = !can(role, 'shopAsClient') || user?.customer_id === booking.customer_id
  const reviewer = can(role, 'reviewVisits')
  const opensAt = finishOpensAt(booking)
  return {
    movable: own && canChangeVisit(role, booking.status),
    confirm: canConfirmVisit(role, booking, now),
    review: own && reviewer && booking.status === 'completed' && !remembered && reviewStillAllowed(booking.end, now),
    hide: can(role, 'moderateReviews') && remembered?.status === 'published' && remembered.id !== null,
    again: isExpiredHold(booking),
    reviewedNote: reviewer && remembered !== null,
    finish: canFinishVisit(role, booking, user?.personnel_id, now),
    finishLater: opensAt !== null && opensAt > now && mayFinishVisit(role, booking, user?.personnel_id),
  }
}

/** Whether any button of the main row is shown. */
export function hasRowActions(flags: ActionFlags): boolean {
  return flags.confirm || flags.movable || flags.review || flags.hide || flags.again
}

export function hasAnyAction(flags: ActionFlags): boolean {
  return hasRowActions(flags) || flags.reviewedNote || flags.finish || flags.finishLater
}
