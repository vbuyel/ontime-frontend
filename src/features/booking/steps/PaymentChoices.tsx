import type { PaymentType } from '@/api/types.ts'
import { paymentOptions } from '@/features/booking/copy.ts'
import type { Quotes } from '@/features/booking/steps/quotes.tsx'
import { formatMoney } from '@/features/visits/format.ts'
import { Skeleton } from '@/ui/Skeleton.tsx'

type Option = (typeof paymentOptions)[number]

type PaymentChoicesProps = {
  quotes: Quotes
  paymentType: PaymentType | null
  onSelect: (type: PaymentType) => void
}

export function PaymentChoices({ quotes, paymentType, onSelect }: PaymentChoicesProps) {
  return (
    <fieldset className="book__stack">
      <legend className="book__legend">Способ оплаты</legend>
      {paymentOptions.map((option) => (
        <PaymentChoice
          key={option.type}
          option={option}
          quote={quotes.byType[option.type]}
          checked={paymentType === option.type}
          onSelect={() => onSelect(option.type)}
        />
      ))}
    </fieldset>
  )
}

type PaymentChoiceProps = {
  option: Option
  quote: Quotes['byType'][PaymentType]
  checked: boolean
  onSelect: () => void
}

function PaymentChoice({ option, quote, checked, onSelect }: PaymentChoiceProps) {
  return (
    <label className={checked ? 'choice choice--selected' : 'choice'}>
      <input type="radio" name="payment_type" value={option.type} checked={checked} onChange={onSelect} />
      <span className="choice__body">
        <span className="choice__title">{option.title}</span>
        <span className="choice__text">{option.subtitle}</span>
        <ChoiceFee quote={quote} />
      </span>
    </label>
  )
}

function ChoiceFee({ quote }: { quote: PaymentChoiceProps['quote'] }) {
  if (quote.isSuccess && quote.data) {
    const fee = formatMoney(quote.data.platform_fee_amount, quote.data.currency)
    return <span className="choice__amount">Комиссия {fee}</span>
  }
  return quote.isLoading ? <Skeleton height={16} width={140} /> : null
}
