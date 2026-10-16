import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { bookingsApi } from '@/api/bookings.ts'
import type { Booking } from '@/api/types.ts'
import { wizardFromBooking, type Screen } from '@/features/booking/book/flow.ts'
import type { BookSources } from '@/features/booking/book/sources.ts'
import { cardDeclined } from '@/features/booking/copy.ts'
import { withoutStripeParams, type StripeReturn } from '@/features/booking/query.ts'
import { errorText } from '@/features/booking/steps.tsx'

type Outcome = { screen: Screen; paid: Booking | null } | { problem: string }

function outcomeFor(stripeReturn: StripeReturn, booking: Booking, timeZone: string | undefined): Outcome {
  if (stripeReturn.ok) {
    return { screen: { kind: 'done', booking, intentType: stripeReturn.intentType }, paid: booking }
  }
  if (!stripeReturn.clientSecret || !stripeReturn.intentType) return { problem: cardDeclined }
  const screen: Screen = {
    kind: 'card',
    wizard: wizardFromBooking(booking, timeZone),
    booking,
    clientSecret: stripeReturn.clientSecret,
    intentType: stripeReturn.intentType,
    notice: cardDeclined,
  }
  return { screen, paid: null }
}

/** Where a return from Stripe's card page leads: the finished booking, the card form again, or an error. */
async function stripeOutcome(stripeReturn: StripeReturn, timeZone: string | undefined): Promise<Outcome> {
  if (!stripeReturn.bookingId) return { problem: cardDeclined }
  try {
    const booking = await bookingsApi.getById(stripeReturn.bookingId, { auth: true })
    return outcomeFor(stripeReturn, booking, timeZone)
  } catch (error) {
    return { problem: errorText(error) }
  }
}

type StripeReturnTargets = {
  setScreen: (screen: Screen) => void
  setReturnProblem: (problem: string) => void
}

function useApplyOutcome({ setScreen, setReturnProblem }: StripeReturnTargets) {
  const queryClient = useQueryClient()
  return (outcome: Outcome) => {
    if ('problem' in outcome) return setReturnProblem(outcome.problem)
    if (outcome.paid) {
      queryClient.setQueryData(['booking', outcome.paid.id], outcome.paid)
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
    }
    setScreen(outcome.screen)
  }
}

/**
 * Resolves Stripe's redirect once the organization (and its time zone) is known,
 * then drops Stripe's parameters from the address.
 */
export function useStripeReturn(stripeReturn: StripeReturn | null, sources: BookSources, targets: StripeReturnTargets) {
  const [, setParams] = useSearchParams()
  const apply = useApplyOutcome(targets)
  const { orgId, orgMismatch, organization } = sources
  const waiting = orgId !== '' && !orgMismatch && organization.isLoading
  const timeZone = organization.data?.timezone
  useEffect(() => {
    if (!stripeReturn || waiting) return
    let cancelled = false
    void stripeOutcome(stripeReturn, timeZone).then((outcome) => {
      if (cancelled) return
      apply(outcome)
      setParams((current) => withoutStripeParams(current), { replace: true })
    })
    return () => {
      cancelled = true
    }
    // `apply` is rebuilt each render; the redirect is resolved once per organization state.
  }, [stripeReturn, waiting, timeZone, setParams])
}
