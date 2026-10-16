import type { ReactNode } from 'react'
import { billingApi } from '@/api/billing.ts'
import {
  formatBillingMoment,
  formatBillingMoney,
  overdueDeletion,
  overdueScale,
  readMonthQuote,
  readSubscription,
  subscriptionStatusView,
  type MonthQuote,
  type SubscriptionView,
} from '@/features/manage/billingView.ts'
import { RedirectButton } from '@/features/manage/billing/RedirectButton.tsx'
import type { BillingPageState, Zone } from '@/features/manage/billing/useBillingPage.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Status } from '@/ui/Status.tsx'

export function SubscriptionSection({ page }: { page: BillingPageState }) {
  const { subscription } = page
  const view = subscription.data ? readSubscription(subscription.data) : null
  return (
    <section id="subscription" className="manage__section manage__anchor" aria-label="Подписка">
      <h2>Подписка</h2>
      {page.returnKind === 'card' ? (
        <p className="manage__note" role="status">
          Возврат из привязки карты. Статус подписки обновлён.
        </p>
      ) : null}
      <SubscriptionState page={page} view={view} />
      <OverdueScale currentPercent={view?.overdue ? view.penaltyPercentage : null} />
      <CardButton />
    </section>
  )
}

function CardButton() {
  return (
    <RedirectButton
      label="Привязать карту"
      busyLabel="Открываем привязку…"
      badUrlText="Не удалось открыть привязку карты"
      request={() => billingApi.createPaymentMethodSession({ auth: true })}
    />
  )
}

const LOADING_BARS = [20, { height: 20, width: '70%' }, { height: 20, width: '50%' }]

function SubscriptionState({ page, view }: { page: BillingPageState; view: SubscriptionView | null }) {
  const { subscription } = page
  if (subscription.isPending) {
    return <LoadingBlock className="manage__list" bars={LOADING_BARS} />
  }
  if (subscription.isError) {
    const message = errorText(subscription.error)
    return <RetryBlock className="manage__list" message={message} onRetry={() => void subscription.refetch()} />
  }
  if (!view) return <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
  const quote = subscription.data ? readMonthQuote(subscription.data) : null
  return <SubscriptionFacts view={view} quote={quote} zone={page.zone} quoteMissing={quote === null} />
}

type SubscriptionFactsProps = { view: SubscriptionView; quote: MonthQuote | null; quoteMissing: boolean; zone: Zone }

function SubscriptionFacts({ view, quote, quoteMissing, zone }: SubscriptionFactsProps) {
  const status = subscriptionStatusView[view.status]
  return (
    <>
      <dl className="manage__facts">
        <Fact label="Статус">
          <Status tone={status.tone}>{status.label}</Status>
        </Fact>
        <Fact label="Конец пробного периода">
          {formatBillingMoment(view.trialEnd, zone.timeZone, zone.zonePending)}
        </Fact>
        <Fact label="Дней просрочки">{view.daysOverdue}</Fact>
        <Fact label="Надбавка">{view.penaltyPercentage}%</Fact>
        <PenaltyFacts view={view} quote={quote} />
      </dl>
      {quote ? <MonthFacts quote={quote} /> : null}
      {quoteMissing ? <p className="manage__note">Суммы месяца в ответе сервера не пришли.</p> : null}
    </>
  )
}

function PenaltyFacts({ view, quote }: { view: SubscriptionView; quote: MonthQuote | null }) {
  const penaltyMoney = view.penaltyAmount
    ? formatBillingMoney(view.penaltyAmount, quote?.sourceCurrency ?? 'USD')
    : null
  return (
    <>
      {penaltyMoney ? <Fact label="Сумма надбавки">{penaltyMoney}</Fact> : null}
      {view.daysUntilDeletion !== null ? <Fact label="До удаления">{view.daysUntilDeletion} дн.</Fact> : null}
    </>
  )
}

function MonthFacts({ quote }: { quote: MonthQuote }) {
  return (
    <>
      <h3 className="manage__subhead">Месяц</h3>
      <dl className="manage__facts">
        {quote.lines.map((line) => (
          <Fact key={line.label} label={line.label}>
            {line.text}
          </Fact>
        ))}
        <Fact label="Итог">{quote.total}</Fact>
      </dl>
    </>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

function OverdueScale({ currentPercent }: { currentPercent: number | null }) {
  return (
    <div className="manage__list">
      <h3 className="manage__subhead">Шкала просрочки</h3>
      <ul className="manage__scale">
        {overdueScale.map((band) => (
          <li key={band.percent} aria-current={currentPercent === band.percent ? 'true' : undefined}>
            {band.text}
          </li>
        ))}
        <li>{overdueDeletion}</li>
      </ul>
    </div>
  )
}

