import { useQuery } from '@tanstack/react-query'
import { bookingsApi } from '@/api/bookings.ts'
import type { PaymentBreakdown, PaymentType } from '@/api/types.ts'
import { errorText } from '@/features/booking/steps/common.tsx'
import { formatMoney } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

function useBookingQuote(serviceAmount: string | null, currency: string | null, scenario: PaymentType) {
  return useQuery({
    queryKey: ['booking-quote', serviceAmount, currency, scenario],
    enabled: serviceAmount !== null && serviceAmount !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => {
      const body = { service_amount: serviceAmount!, scenario, currency: currency || undefined }
      return bookingsApi.quote(body, { auth: true, signal })
    },
  })
}

/** Both payment scenarios are priced up front so each choice can show its fee. */
export function useQuotes(serviceAmount: string | null, currency: string | null, paymentType: PaymentType | null) {
  const onSite = useBookingQuote(serviceAmount, currency, 'on_site')
  const prepaid = useBookingQuote(serviceAmount, currency, 'prepaid')
  const byType = { on_site: onSite, prepaid } as const
  const selected = paymentType ? byType[paymentType] : null
  const busy = Boolean(serviceAmount) && (onSite.isLoading || prepaid.isLoading)
  const failed = selected?.error ?? (onSite.isError && prepaid.isError ? (onSite.error ?? prepaid.error) : null)
  function retry() {
    void onSite.refetch()
    void prepaid.refetch()
  }
  return { byType, selected, busy, failed, retry }
}

export type Quotes = ReturnType<typeof useQuotes>

export function QuoteRetry({ quotes }: { quotes: Quotes }) {
  if (!quotes.failed) return null
  return (
    <div className="book__list">
      <ErrorMessage>{errorText(quotes.failed)}</ErrorMessage>
      <Button variant="normal" onClick={quotes.retry}>
        Повторить расчёт
      </Button>
    </div>
  )
}

/** What the card is held for with the chosen way to pay. */
export function QuoteDue({ quotes, paymentType }: { quotes: Quotes; paymentType: PaymentType | null }) {
  const quote = quotes.selected
  if (quote?.isSuccess && quote.data) {
    return (
      <div className="book-paydue-card">
        <p className="book-paydue-card__label">К холду по выбранному способу</p>
        <QuoteAmounts quote={quote.data} />
      </div>
    )
  }
  return paymentType && quotes.busy ? <Skeleton height={72} /> : null
}

function QuoteAmounts({ quote }: { quote: PaymentBreakdown }) {
  const currency = quote.currency
  const onSite = Number.parseFloat(quote.on_site_amount)
  return (
    <dl className="book-paydue">
      <DueRow term="Комиссия" amount={formatMoney(quote.platform_fee_amount, currency)} accent />
      <DueRow term="Онлайн сейчас" amount={formatMoney(quote.total_online_amount, currency)} />
      {Number.isFinite(onSite) && onSite > 0 ? (
        <DueRow term="В организации" amount={formatMoney(quote.on_site_amount, currency)} />
      ) : null}
    </dl>
  )
}

function DueRow({ term, amount, accent = false }: { term: string; amount: string; accent?: boolean }) {
  return (
    <div className={accent ? 'book-paydue__row book-paydue__row--accent' : 'book-paydue__row'}>
      <dt>{term}</dt>
      <dd>{amount}</dd>
    </div>
  )
}

