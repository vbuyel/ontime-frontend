import type { Booking, ConnectStatus, Subscription, SubscriptionStatus } from '@/api/types.ts'
import { addDays, mondayOf } from '@/features/booking/time.ts'
import { dayBounds } from '@/features/work/day.ts'

/** Same seven-day span as the first overdue band in billing. */
const trialWarningMs = 7 * 24 * 60 * 60 * 1000

const subscriptionStatuses = new Set<SubscriptionStatus>(['trialing', 'active', 'past_due', 'unpaid', 'canceled'])

export type SubscriptionAlert = 'past_due' | 'unpaid' | 'trial_ending'

export function subscriptionAlert(subscription: Subscription, now: number): SubscriptionAlert | null {
  if (!subscriptionStatuses.has(subscription.status)) return null
  if (subscription.status === 'past_due') return 'past_due'
  if (subscription.status === 'unpaid') return 'unpaid'
  if (subscription.status !== 'trialing' || !subscription.trial_end) return null
  const end = Date.parse(subscription.trial_end)
  if (Number.isNaN(end) || end - now > trialWarningMs) return null
  return 'trial_ending'
}

export function connectAcceptsCharges(status: ConnectStatus): boolean {
  return status.charges_enabled === true
}

const occupancyFormat = new Intl.NumberFormat('ru', {
  style: 'percent',
  maximumFractionDigits: 1,
})

/** `occupancy_rate` is 0–1. The label is that rate as a percent, not a recount of bookings. */
export function occupancyLabel(rate: number): string {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return '—'
  return occupancyFormat.format(rate)
}

/** Inclusive start day and inclusive end day, as booking `from` / exclusive `to`. */
export function periodBounds(
  fromDay: string,
  toDay: string,
  timeZone: string,
): { from: string; to: string } | null {
  if (fromDay > toDay) return null
  const start = dayBounds(fromDay, timeZone)
  const end = dayBounds(toDay, timeZone)
  if (!start || !end) return null
  return { from: start.from, to: end.to }
}

export function weekRange(today: string): { from: string; to: string } {
  const from = mondayOf(today)
  return { from, to: addDays(from, 6) }
}

export type MasterLane = {
  id: string
  name: string
  bookings: Booking[]
}

export function masterLanes(
  masters: readonly { id: string; name: string }[],
  bookings: readonly Booking[],
  selectedId: string,
): MasterLane[] {
  const selected = selectedId.trim()
  const named = masters.map((master) => ({
    id: master.id,
    name: master.name.trim() || 'Мастер',
  }))
  const source = selected ? named.filter((master) => master.id === selected) : named
  const lanes: MasterLane[] = source.map((master) => ({
    id: master.id,
    name: master.name,
    bookings: bookings.filter((booking) => booking.personnel_id === master.id),
  }))

  if (selected) {
    if (lanes.length > 0) return lanes
    return [
      {
        id: selected,
        name: 'Мастер',
        bookings: bookings.filter((booking) => booking.personnel_id === selected),
      },
    ]
  }

  const known = new Set(lanes.map((lane) => lane.id))
  for (const booking of bookings) {
    if (known.has(booking.personnel_id)) continue
    known.add(booking.personnel_id)
    lanes.push({
      id: booking.personnel_id,
      name: 'Мастер',
      bookings: bookings.filter((item) => item.personnel_id === booking.personnel_id),
    })
  }
  return lanes
}
