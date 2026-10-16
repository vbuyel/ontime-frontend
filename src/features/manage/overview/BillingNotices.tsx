import { Link } from 'react-router'
import type { Subscription } from '@/api/types.ts'
import { connectAcceptsCharges, subscriptionAlert, type SubscriptionAlert } from '@/features/manage/model.ts'
import type { Overview } from '@/features/manage/overview/useOverview.ts'
import { QueryRetry } from '@/features/manage/parts.tsx'
import { formatVisitMoment } from '@/features/visits/format.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

const alertText: Record<Exclude<SubscriptionAlert, 'trial_ending'>, string> = {
  past_due: 'Подписка просрочена.',
  unpaid: 'Подписка не оплачена.',
}

function trialEndingText(trialEnd: string | null | undefined, timeZone: string | undefined): string {
  if (!trialEnd || !timeZone) return 'Пробный период скоро закончится.'
  const when = formatVisitMoment(trialEnd, timeZone)
  return when ? `Пробный период заканчивается ${when}.` : 'Пробный период скоро закончится.'
}

/** The warning about the subscription, if there is one to show. */
function subscriptionText(subscription: Subscription | undefined, timeZone: string | undefined): string | null {
  const alert = subscription ? subscriptionAlert(subscription, Date.now()) : null
  if (alert === 'trial_ending') return trialEndingText(subscription?.trial_end, timeZone)
  return alert ? alertText[alert] : null
}

export function BillingNotices({ overview }: { overview: Overview }) {
  return (
    <>
      <SubscriptionNotice overview={overview} />
      <ConnectNotice overview={overview} />
    </>
  )
}

function SubscriptionNotice({ overview }: { overview: Overview }) {
  const { subscription } = overview
  const data = subscription.data
  const text = subscriptionText(data, overview.timeZone)
  return (
    <>
      {subscription.isPending ? <Skeleton height={52} /> : null}
      <QueryRetry query={subscription} />
      {!subscription.isError && data && typeof data.status !== 'string' ? <Unreadable /> : null}
      {text ? <Banner text={text} to="/manage/billing#subscription" /> : null}
      {data?.plan_chosen === false ? (
        <Banner text="Тариф не выбран: мастеров и услуги пока нельзя добавить." to="/manage/billing#plan" />
      ) : null}
    </>
  )
}

function ConnectNotice({ overview }: { overview: Overview }) {
  const { connect } = overview
  const status = connect.data
  return (
    <>
      {connect.isPending ? <Skeleton height={52} /> : null}
      <QueryRetry query={connect} />
      {!connect.isError && status && typeof status.charges_enabled !== 'boolean' ? <Unreadable /> : null}
      {status && !connectAcceptsCharges(status) ? (
        <Banner text="Организация не принимает онлайн-оплату." to="/manage/billing#connect" />
      ) : null}
    </>
  )
}

function Unreadable() {
  return <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
}

function Banner({ text, to }: { text: string; to: string }) {
  return (
    <p className="manage__banner">
      <span>{text}</span>
      <Link className="text-link" to={to}>
        Подписка и выплаты
      </Link>
    </p>
  )
}
