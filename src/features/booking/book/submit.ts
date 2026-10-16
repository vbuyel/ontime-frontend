import { useQueryClient } from '@tanstack/react-query'
import { bookingsApi } from '@/api/bookings.ts'
import { isApiError } from '@/api/http.ts'
import type { BookingCreated, PaymentType, Slot } from '@/api/types.ts'
import type { Screen, Wizard } from '@/features/booking/book/flow.ts'
import {
  missingStripeKey,
  paymentsClosedDetail,
  salonClosed,
  slotTaken,
  slotTakenDetail,
} from '@/features/booking/copy.ts'
import { readIntentType } from '@/features/booking/query.ts'
import { stripePublishableKey } from '@/features/booking/stripe.ts'

/** A refused booking: the text to show and whether the chosen time is gone. */
function paymentFailure(error: unknown): { text: string; backToSlots: boolean } {
  if (!isApiError(error)) return { text: 'Нет соединения с сервером', backToSlots: false }
  if (error.status === 402 || (error.status === 409 && error.detail === paymentsClosedDetail)) {
    return { text: salonClosed, backToSlots: false }
  }
  if (error.status === 409) {
    const text = error.detail === slotTakenDetail ? slotTaken : error.detail || 'Запись не создана.'
    return { text, backToSlots: true }
  }
  return { text: error.detail || 'Запрос не выполнен', backToSlots: false }
}

/** A wizard with every answer the booking request needs. */
type Ready = Wizard & { slot: Slot; serviceId: string; customerId: string; paymentType: PaymentType }

function isReady(wizard: Wizard): wizard is Ready {
  return Boolean(wizard.slot && wizard.serviceId && wizard.customerId && wizard.paymentType)
}

function createBooking(wizard: Ready) {
  const body = {
    customer_id: wizard.customerId,
    service_id: wizard.serviceId,
    personnel_id: wizard.slot.personnel_id,
    start: wizard.slot.start,
    payment_type: wizard.paymentType,
  }
  return bookingsApi.create(body, { auth: true })
}

/** The card form for a new booking, or null when the salon sent no card setup. */
function cardScreen(created: BookingCreated, wizard: Wizard): Screen | null {
  const intentType = readIntentType(created.payment?.intent_type)
  const clientSecret = created.payment?.client_secret?.trim() ?? ''
  if (intentType !== 'setup_intent' || clientSecret === '') return null
  const next = { ...wizard, pending: false, notice: null }
  return { kind: 'card', wizard: next, booking: created, clientSecret, intentType, notice: null }
}

type SubmitTargets = {
  setScreen: (screen: Screen) => void
  patchWizard: (patch: (current: Wizard) => Wizard) => void
}

function useFailBooking({ setScreen, patchWizard }: SubmitTargets) {
  const queryClient = useQueryClient()
  return (current: Wizard, error: unknown) => {
    const failure = paymentFailure(error)
    if (!failure.backToSlots) return patchWizard((state) => ({ ...state, pending: false, notice: failure.text }))
    void queryClient.invalidateQueries({ queryKey: ['availability', current.serviceId, current.day] })
    const wizard = { ...current, pending: false, slot: null, step: 'slot' as const, notice: failure.text }
    setScreen({ kind: 'wizard', wizard })
  }
}

/** Creates the booking and opens the card form; a taken time sends the client back to the times.
 *  No payment instructions (e.g. development mode) → done without Stripe. */
export function useSubmitBooking({ setScreen, patchWizard }: SubmitTargets) {
  const queryClient = useQueryClient()
  const fail = useFailBooking({ setScreen, patchWizard })
  return async (current: Wizard) => {
    if (current.pending || !isReady(current)) return
    patchWizard((state) => ({ ...state, pending: true, notice: null }))
    try {
      const created = await createBooking(current)
      queryClient.setQueryData(['booking', created.id], created)
      const card = cardScreen(created, current)
      if (card) {
        if (stripePublishableKey() === '') {
          return patchWizard((state) => ({ ...state, pending: false, notice: missingStripeKey }))
        }
        setScreen(card)
        return
      }
      setScreen({ kind: 'done', booking: created, intentType: null })
    } catch (error) {
      fail(current, error)
    }
  }
}
