import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import type { Stripe, StripeElements } from '@stripe/stripe-js'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import type { Booking, PaymentType } from '@/api/types.ts'
import { cardChargeLine, cardDeclined } from '@/features/booking/copy.ts'
import { bookingReturnUrl, type IntentType } from '@/features/booking/query.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

const chargeInsteadOfSetup = 'Организация прислала списание вместо сохранения карты. Запись не подтверждена.'

type CardFormProps = {
  booking: Booking
  paymentType: PaymentType | null
  intentType: IntentType
  notice: string | null
  onDone: () => void
}

/** Saves the card with Stripe (redirecting only when the bank asks); null on success, else the error. */
async function saveCard(stripe: Stripe, elements: StripeElements, returnUrl: string): Promise<string | null> {
  try {
    const result = await stripe.confirmSetup({
      elements,
      redirect: 'if_required',
      confirmParams: { return_url: returnUrl },
    })
    if (result.error) return result.error.message || cardDeclined
    return result.setupIntent.status === 'succeeded' ? null : cardDeclined
  } catch {
    return 'Нет соединения с сервером'
  }
}

function useSaveCard({ booking, intentType, onDone }: CardFormProps) {
  const stripe = useStripe()
  const elements = useElements()
  const [params] = useSearchParams()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!stripe || !elements || submitting) return
    if (intentType !== 'setup_intent') return setError(chargeInsteadOfSetup)
    setSubmitting(true)
    setError(null)
    const failure = await saveCard(stripe, elements, bookingReturnUrl(params, booking.id))
    setSubmitting(false)
    if (failure) setError(failure)
    else onDone()
  }
  return { ready: Boolean(stripe && elements), submitting, error, onSubmit }
}

export function CardForm(props: CardFormProps) {
  const card = useSaveCard(props)
  const message = card.error ?? props.notice
  return (
    <form className="book__stack" noValidate onSubmit={(event) => void card.onSubmit(event)}>
      {message ? <ErrorMessage>{message}</ErrorMessage> : null}
      <p className="book__note">
        {props.paymentType
          ? cardChargeLine(props.paymentType)
          : 'Подтвердите карту тем секретом, который прислала организация.'}
      </p>
      <PaymentElement />
      <SaveCardButton card={card} />
    </form>
  )
}

function SaveCardButton({ card }: { card: ReturnType<typeof useSaveCard> }) {
  return (
    <BusyButton
      type="submit"
      variant="primary"
      pending={card.submitting}
      disabled={!card.ready || card.submitting}
      busyLabel="Сохраняем карту…"
    >
      Сохранить карту
    </BusyButton>
  )
}
