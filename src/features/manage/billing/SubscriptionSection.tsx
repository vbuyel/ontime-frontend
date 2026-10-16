import type { ReactNode } from 'react'
import { billingApi } from '@/api/billing.ts'
import {
  formatBillingMoment,
  formatBillingMoney,
  formatPlanMoney,
  overdueDeletion,
  overdueScale,
  planTotal,
  readPlan,
  readPlanPrices,
  readSubscription,
  subscriptionStatusView,
  type PlanPrices,
  type PlanView,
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
    <section id="subscription" className="billing-card manage__anchor" aria-label="Подписка">
      <div className="billing-card__head">
        <h2>Подписка</h2>
        {view ? <SubscriptionStatus view={view} /> : null}
      </div>
      {page.returnKind === 'card' ? (
        <p className="billing-card__note" role="status">
          Возврат из привязки карты. Статус подписки обновлён.
        </p>
      ) : null}
      <SubscriptionState page={page} view={view} />
      <CardButton />
    </section>
  )
}

function SubscriptionStatus({ view }: { view: SubscriptionView }) {
  const status = subscriptionStatusView[view.status]
  return <Status tone={status.tone}>{status.label}</Status>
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
  if (!view || !subscription.data) return <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
  const plan = readPlan(subscription.data)
  const prices = readPlanPrices(subscription.data)
  return (
    <>
      {plan && prices ? <PlanBill plan={plan} prices={prices} /> : <PlanMissing />}
      <SubscriptionFacts view={view} zone={page.zone} currency={subscription.data.currency ?? 'USD'} />
      <OverdueScale currentPercent={view.overdue ? view.penaltyPercentage : null} open={view.overdue} />
    </>
  )
}

function PlanMissing() {
  return <p className="billing-card__note">Тариф в ответе сервера не пришёл.</p>
}

/** What the organization pays for: the fixed plan, line by line, and how much of it is in use. */
function PlanBill({ plan, prices }: { plan: PlanView; prices: PlanPrices }) {
  const money = (value: number) => formatPlanMoney(value, prices.currency)
  if (!plan.chosen) {
    return (
      <p className="billing-card__note">
        Тариф ещё не выбран. Пока его нет, нельзя добавить мастеров и услуги — выберите тариф справа.
      </p>
    )
  }
  return (
    <>
      <ul className="billing-prices">
        <PriceLine label="База (администратор)" price={money(prices.base)} />
        <PriceLine
          label={`Мастера · ${plan.personnel} × ${money(prices.personnel)}`}
          price={money(prices.personnel * plan.personnel)}
        />
        <PriceLine
          label={`Услуги · ${plan.services} × ${money(prices.service)}`}
          price={money(prices.service * plan.services)}
        />
      </ul>
      <p className="billing-total">
        <span>Итого:</span> <strong>{money(planTotal(prices, plan.personnel, plan.services))}</strong>
        <span>/мес</span>
      </p>
      <div className="billing-usage">
        <Usage label="Мастера" used={plan.usedPersonnel} limit={plan.personnel} />
        <Usage label="Услуги" used={plan.usedServices} limit={plan.services} />
      </div>
    </>
  )
}

function PriceLine({ label, price }: { label: string; price: string }) {
  return (
    <li>
      <span>{label}</span>
      <b>{price}</b>
    </li>
  )
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100
  return (
    <div className="billing-usage__row">
      <span className="billing-usage__label">
        {label}
        <b>
          {used} из {limit}
        </b>
      </span>
      <span
        className={`billing-usage__bar${used >= limit ? ' billing-usage__bar--full' : ''}`}
        role="meter"
        aria-label={`${label}: ${used} из ${limit}`}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={used}
      >
        <span style={{ width: `${percent}%` }} />
      </span>
    </div>
  )
}

type SubscriptionFactsProps = { view: SubscriptionView; zone: Zone; currency: string }

function SubscriptionFacts({ view, zone, currency }: SubscriptionFactsProps) {
  const penaltyMoney = view.penaltyAmount ? formatBillingMoney(view.penaltyAmount, currency) : null
  return (
    <dl className="manage__facts billing-facts">
      {view.status === 'trialing' ? (
        <Fact label="Конец пробного периода">{formatBillingMoment(view.trialEnd, zone.timeZone, zone.zonePending)}</Fact>
      ) : null}
      {view.overdue ? (
        <>
          <Fact label="Дней просрочки">{view.daysOverdue}</Fact>
          <Fact label="Надбавка">{view.penaltyPercentage}%</Fact>
          {penaltyMoney ? <Fact label="Сумма надбавки">{penaltyMoney}</Fact> : null}
          {view.daysUntilDeletion !== null ? <Fact label="До удаления">{view.daysUntilDeletion} дн.</Fact> : null}
        </>
      ) : null}
    </dl>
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

function OverdueScale({ currentPercent, open }: { currentPercent: number | null; open: boolean }) {
  return (
    <details className="billing-scale" open={open}>
      <summary>Что будет при просрочке</summary>
      <ul className="manage__scale">
        {overdueScale.map((band) => (
          <li key={band.percent} aria-current={currentPercent === band.percent ? 'true' : undefined}>
            {band.text}
          </li>
        ))}
        <li>{overdueDeletion}</li>
      </ul>
    </details>
  )
}
