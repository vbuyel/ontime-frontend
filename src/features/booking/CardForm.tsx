import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import type { Booking, PaymentType } from '@/api/types.ts'
import { cardChargeLine, cardDeclined } from '@/features/booking/copy.ts'
import { bookingReturnUrl, type IntentType } from '@/features/booking/query.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

const settled = new Set(['succeeded', 'processing', 'requires_capture'])

export function CardForm({
  booking,
  paymentType,
  intentType,
  notice,
  onDone,
}: {
  booking: Booking
  paymentType: PaymentType | null
  intentType: IntentType
  notice: string | null
  onDone: () => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [params] = useSearchParams()
  const [submitting, setSubmitting] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const message = localError ?? notice

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!stripe || !elements || submitting) return
    setSubmitting(true)
    setLocalError(null)
    const returnUrl = bookingReturnUrl(params, booking.id)
    try {
      if (intentType === 'payment_intent') {
        const result = await stripe.confirmPayment({
          elements,
          redirect: 'if_required',
          confirmParams: { return_url: returnUrl },
        })
        if (result.error) {
          setLocalError(result.error.message || cardDeclined)
          return
        }
        if (!settled.has(result.paymentIntent.status)) {
          setLocalError(cardDeclined)
          return
        }
      } else {
        const result = await stripe.confirmSetup({
          elements,
          redirect: 'if_required',
          confirmParams: { return_url: returnUrl },
        })
        if (result.error) {
          setLocalError(result.error.message || cardDeclined)
          return
        }
        if (result.setupIntent.status !== 'succeeded') {
          setLocalError(cardDeclined)
          return
        }
      }
      onDone()
    } catch {
      setLocalError('Нет соединения с сервером')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="book__stack" noValidate onSubmit={(event) => void onSubmit(event)}>
      {message ? <ErrorMessage>{message}</ErrorMessage> : null}
      <p className="book__note">
        {paymentType
          ? cardChargeLine(paymentType, intentType)
          : 'Подтвердите карту тем секретом, который прислал салон.'}
      </p>
      <PaymentElement />
      <Button type="submit" variant="primary" disabled={!stripe || !elements || submitting}>
        {submitting ? 'Подтверждаем…' : 'Подтвердить карту'}
      </Button>
    </form>
  )
}
