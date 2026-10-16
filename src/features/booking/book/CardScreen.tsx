import { Elements } from '@stripe/react-stripe-js'
import { useQueryClient } from '@tanstack/react-query'
import type { RefObject } from 'react'
import type { Service } from '@/api/types.ts'
import { MoscowDeadline } from '@/features/booking/book/DoneScreen.tsx'
import { wizardForOtherTime, type CardScreenState, type Screen } from '@/features/booking/book/flow.ts'
import { BookFrame } from '@/features/booking/book/frame.tsx'
import { CardForm } from '@/features/booking/CardForm.tsx'
import { missingStripeKey } from '@/features/booking/copy.ts'
import { MoneyFacts } from '@/features/booking/facts.tsx'
import { isPaymentType } from '@/features/booking/query.ts'
import { getStripe } from '@/features/booking/stripe.ts'
import { visitCurrency } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

const stripeAppearance = {
  theme: 'stripe' as const,
  variables: {
    colorPrimary: '#1a8f8a',
    colorBackground: '#ffffff',
    colorText: '#1a1f24',
    colorDanger: '#d9776f',
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', 'Helvetica Neue', sans-serif",
    borderRadius: '10px',
  },
}

type CardScreenProps = {
  card: CardScreenState
  service: Service | undefined
  showMoscowDeadline: boolean
  titleRef: RefObject<HTMLHeadingElement | null>
  setScreen: (screen: Screen) => void
}

export function CardScreen({ card, service, showMoscowDeadline, titleRef, setScreen }: CardScreenProps) {
  const booking = card.booking
  return (
    <BookFrame>
      <h2 ref={titleRef} tabIndex={-1}>
        Карта
      </h2>
      {showMoscowDeadline && booking.status === 'held' ? <MoscowDeadline booking={booking} /> : null}
      <MoneyFacts booking={booking} currency={visitCurrency(booking.currency, service?.currency)} />
      <StripeCard card={card} setScreen={setScreen} />
      <Button variant="quiet" onClick={() => setScreen({ kind: 'wizard', wizard: wizardForOtherTime(card.wizard) })}>
        Выбрать другое время
      </Button>
    </BookFrame>
  )
}

function useFinishCard(card: CardScreenState, setScreen: (screen: Screen) => void) {
  const queryClient = useQueryClient()
  return () => {
    queryClient.setQueryData(['booking', card.booking.id], card.booking)
    void queryClient.invalidateQueries({ queryKey: ['bookings'] })
    setScreen({ kind: 'done', booking: card.booking, intentType: card.intentType })
  }
}

function StripeCard({ card, setScreen }: Pick<CardScreenProps, 'card' | 'setScreen'>) {
  const stripe = getStripe()
  const onDone = useFinishCard(card, setScreen)
  if (!stripe) return <ErrorMessage>{missingStripeKey}</ErrorMessage>
  const booking = card.booking
  const options = { clientSecret: card.clientSecret, locale: 'ru' as const, appearance: stripeAppearance }
  return (
    <Elements stripe={stripe} options={options}>
      <CardForm
        booking={booking}
        paymentType={isPaymentType(booking.payment_type) ? booking.payment_type : null}
        intentType={card.intentType}
        notice={card.notice}
        onDone={onDone}
      />
    </Elements>
  )
}
