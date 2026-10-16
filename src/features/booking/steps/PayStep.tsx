import type { PaymentType } from '@/api/types.ts'
import { paymentDisclaimer, paymentOptions } from '@/features/booking/copy.ts'
import { stripePublishableKey } from '@/features/booking/stripe.ts'
import { PaymentChoices } from '@/features/booking/steps/PaymentChoices.tsx'
import { QuoteDue, QuoteRetry, useQuotes, type Quotes } from '@/features/booking/steps/quotes.tsx'
import { Button } from '@/ui/Button.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

export type PaySummary = {
  service: string | null
  day: string | null
  time: string | null
  master: string | null
  price: string | null
}

type PayStepProps = {
  summary: PaySummary
  serviceAmount: string | null
  currency: string | null
  priceError: string | null
  onRetryPrice: () => void
  paymentType: PaymentType | null
  pending: boolean
  onSelect: (type: PaymentType) => void
  onSubmit: () => void
}

export function PayStep(props: PayStepProps) {
  const { paymentType, pending } = props
  // Stripe is only needed if the API returns a SetupIntent. In development mode the
  // backend waives card setup, so a missing publishable key must not block submit.
  const needsCardUi = stripePublishableKey() !== ''
  const quotes = useQuotes(props.serviceAmount, props.currency, paymentType)
  return (
    <div className="book__stack book__pay">
      <PriceState {...props} />
      <PaymentChoices quotes={quotes} paymentType={paymentType} onSelect={props.onSelect} />
      <QuoteRetry quotes={quotes} />
      <QuoteDue quotes={quotes} paymentType={paymentType} />
      <PayDetails paymentType={paymentType} />
      <ToCardButton
        disabled={pending || paymentType === null}
        pending={pending}
        label={needsCardUi ? 'Перейти к карте' : 'Записаться'}
        onClick={props.onSubmit}
      />
    </div>
  )
}

type ToCardButtonProps = { disabled: boolean; pending: boolean; label: string; onClick: () => void }

function ToCardButton({ disabled, pending, label, onClick }: ToCardButtonProps) {
  return (
    <Button variant="primary" disabled={disabled} onClick={onClick}>
      {pending ? 'Записываем…' : label}
    </Button>
  )
}

function PriceState({ priceError, onRetryPrice, summary }: PayStepProps) {
  if (!priceError) return <SummaryCard summary={summary} />
  return <RetryBlock className="book__list" message={priceError} onRetry={onRetryPrice} />
}

function SummaryCard({ summary }: { summary: PaySummary }) {
  return (
    <div className="book-summary">
      <SummaryHead summary={summary} />
      <dl className="book-summary__meta">
        <SummaryFact term="День" value={summary.day} />
        <SummaryFact term="Время" value={summary.time} />
        <SummaryFact term="Мастер" value={summary.master} />
      </dl>
    </div>
  )
}

function SummaryHead({ summary }: { summary: PaySummary }) {
  if (!summary.service) return <Skeleton height={48} />
  return (
    <div className="book-summary__head">
      <p className="book-summary__service">{summary.service}</p>
      {summary.price ? <p className="book-summary__price">{summary.price}</p> : <Skeleton height={20} width={120} />}
    </div>
  )
}

function SummaryFact({ term, value }: { term: string; value: string | null }) {
  if (!value) return null
  return (
    <>
      <dt>{term}</dt>
      <dd>{value}</dd>
    </>
  )
}

function PayDetails({ paymentType }: { paymentType: PaymentType | null }) {
  const selected = paymentOptions.find((option) => option.type === paymentType)
  return (
    <>
      {selected ? (
        <details className="book__details">
          <summary>Как это работает</summary>
          <p>{selected.detail}</p>
        </details>
      ) : null}
      <details className="book__details">
        <summary>О сроках</summary>
        <p>{paymentDisclaimer}</p>
      </details>
    </>
  )
}

export type { Quotes }
