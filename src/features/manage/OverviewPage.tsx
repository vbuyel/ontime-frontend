import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { getDashboard } from '@/api/analytics.ts'
import { getConnectStatus, getSubscription } from '@/api/billing.ts'
import type { Page } from '@/api/http.ts'
import { getOrganization } from '@/api/organizations.ts'
import { listPersonnel } from '@/api/personnel.ts'
import { listServices } from '@/api/services.ts'
import type { ConnectStatus, DashboardStats, Subscription } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { formatMoney, formatVisitMoment } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import {
  connectAcceptsCharges,
  occupancyLabel,
  subscriptionAlert,
  type SubscriptionAlert,
} from '@/features/manage/model.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './manage.css'

const alertText: Record<Exclude<SubscriptionAlert, 'trial_ending'>, string> = {
  past_due: 'Подписка просрочена.',
  unpaid: 'Подписка не оплачена.',
}

export function OverviewPage() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''

  const dashboard = useQuery({
    queryKey: ['analytics', 'dashboard'],
    retry: false,
    queryFn: ({ signal }) => getDashboard({ auth: true, signal }),
  })

  const subscription = useQuery({
    queryKey: ['billing', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => getSubscription({ auth: true, signal }),
  })

  const connect = useQuery({
    queryKey: ['billing', 'connect'],
    retry: false,
    queryFn: ({ signal }) => getConnectStatus({ auth: true, signal }),
  })

  const services = useQuery({
    queryKey: ['services', 'exists'],
    retry: false,
    queryFn: ({ signal }) => listServices({ limit: 1 }, { auth: true, signal }),
  })

  const personnel = useQuery({
    queryKey: ['personnel', 'exists'],
    retry: false,
    queryFn: ({ signal }) => listPersonnel({ limit: 1 }, { auth: true, signal }),
  })

  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  const alert = subscription.data ? subscriptionAlert(subscription.data, Date.now()) : null
  const trialText =
    alert === 'trial_ending' ? trialEndingText(subscription.data?.trial_end, organization.data?.timezone) : null

  return (
    <div className="manage">
      <h1>Обзор</h1>
      <BillingNotices
        subscription={subscription.data}
        subscriptionError={subscription.isError ? subscription.error : null}
        subscriptionPending={subscription.isPending}
        alert={alert}
        trialText={trialText}
        connectStatus={connect.data}
        connectError={connect.isError ? connect.error : null}
        connectPending={connect.isPending}
        onRetrySubscription={() => void subscription.refetch()}
        onRetryConnect={() => void connect.refetch()}
      />
      <DashboardNumbers
        stats={dashboard.data}
        pending={dashboard.isPending}
        error={dashboard.isError ? dashboard.error : null}
        onRetry={() => void dashboard.refetch()}
      />
      <CatalogLinks
        services={services.data}
        servicesPending={services.isPending}
        servicesError={services.isError ? services.error : null}
        personnel={personnel.data}
        personnelPending={personnel.isPending}
        personnelError={personnel.isError ? personnel.error : null}
        onRetryServices={() => void services.refetch()}
        onRetryPersonnel={() => void personnel.refetch()}
      />
      <div className="manage__actions">
        <Link className="button button--normal" to="/manage/schedule">
          К расписанию
        </Link>
        <Link className="button button--primary" to="/book">
          Новая запись
        </Link>
      </div>
    </div>
  )
}

function BillingNotices({
  subscription,
  subscriptionError,
  subscriptionPending,
  alert,
  trialText,
  connectStatus,
  connectError,
  connectPending,
  onRetrySubscription,
  onRetryConnect,
}: {
  subscription: Subscription | undefined
  subscriptionError: unknown
  subscriptionPending: boolean
  alert: SubscriptionAlert | null
  trialText: string | null
  connectStatus: ConnectStatus | undefined
  connectError: unknown
  connectPending: boolean
  onRetrySubscription: () => void
  onRetryConnect: () => void
}) {
  const subscriptionText = alert === 'trial_ending' ? trialText : alert ? alertText[alert] : null
  const chargesOff = connectStatus ? !connectAcceptsCharges(connectStatus) : false

  return (
    <>
      {subscriptionPending ? <Skeleton height={52} /> : null}
      {subscriptionError ? (
        <div className="manage__list">
          <ErrorMessage>{errorText(subscriptionError)}</ErrorMessage>
          <Button variant="normal" onClick={onRetrySubscription}>
            Повторить
          </Button>
        </div>
      ) : null}
      {!subscriptionPending && !subscriptionError && subscription && !isSubscriptionShape(subscription) ? (
        <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
      ) : null}
      {subscriptionText ? (
        <p className="manage__banner">
          <span>{subscriptionText}</span>
          <Link className="text-link" to="/manage/billing#subscription">
            Подписка и выплаты
          </Link>
        </p>
      ) : null}
      {connectPending ? <Skeleton height={52} /> : null}
      {connectError ? (
        <div className="manage__list">
          <ErrorMessage>{errorText(connectError)}</ErrorMessage>
          <Button variant="normal" onClick={onRetryConnect}>
            Повторить
          </Button>
        </div>
      ) : null}
      {!connectPending && !connectError && connectStatus && typeof connectStatus.charges_enabled !== 'boolean' ? (
        <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
      ) : null}
      {chargesOff ? (
        <p className="manage__banner">
          <span>Организация не принимает онлайн-оплату.</span>
          <Link className="text-link" to="/manage/billing#connect">
            Подписка и выплаты
          </Link>
        </p>
      ) : null}
    </>
  )
}

function DashboardNumbers({
  stats,
  pending,
  error,
  onRetry,
}: {
  stats: DashboardStats | undefined
  pending: boolean
  error: unknown
  onRetry: () => void
}) {
  if (pending) {
    return (
      <div className="manage__stats" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={88} />
        <Skeleton height={88} />
        <Skeleton height={88} />
        <Skeleton height={88} />
      </div>
    )
  }
  if (error || !stats || !isDashboardShape(stats)) {
    return (
      <div className="manage__list">
        <ErrorMessage>{error ? errorText(error) : 'Сервер вернул непонятный ответ'}</ErrorMessage>
        <Button variant="normal" onClick={onRetry}>
          Повторить
        </Button>
      </div>
    )
  }

  const revenue =
    typeof stats.monthly_revenue === 'string' || typeof stats.monthly_revenue === 'number'
      ? formatMoney(String(stats.monthly_revenue), stats.currency?.trim() || null)
      : '—'

  return (
    <section className="manage__stats" aria-label="Сводка">
      <Stat label="Записи сегодня" value={String(stats.today_bookings)} />
      <Stat label="Выручка месяца" value={revenue} />
      <Stat label="Новые клиенты" value={String(stats.new_customers)} />
      <Stat label="Загрузка" value={occupancyLabel(stats.occupancy_rate)} />
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <article className="manage__stat">
      <span className="manage__stat-value">{value}</span>
      <span className="manage__stat-label">{label}</span>
    </article>
  )
}

function CatalogLinks({
  services,
  servicesPending,
  servicesError,
  personnel,
  personnelPending,
  personnelError,
  onRetryServices,
  onRetryPersonnel,
}: {
  services: Page<unknown> | undefined
  servicesPending: boolean
  servicesError: unknown
  personnel: Page<unknown> | undefined
  personnelPending: boolean
  personnelError: unknown
  onRetryServices: () => void
  onRetryPersonnel: () => void
}) {
  if (servicesPending || personnelPending) return <Skeleton height={24} width="180px" />

  const serviceCount = itemCount(services)
  const masterCount = itemCount(personnel)

  return (
    <>
      {servicesError ? (
        <div className="manage__list">
          <ErrorMessage>{errorText(servicesError)}</ErrorMessage>
          <Button variant="normal" onClick={onRetryServices}>
            Повторить
          </Button>
        </div>
      ) : null}
      {personnelError ? (
        <div className="manage__list">
          <ErrorMessage>{errorText(personnelError)}</ErrorMessage>
          <Button variant="normal" onClick={onRetryPersonnel}>
            Повторить
          </Button>
        </div>
      ) : null}
      {!servicesError && serviceCount === null ? <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage> : null}
      {!personnelError && masterCount === null ? <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage> : null}
      {serviceCount === 0 || masterCount === 0 ? (
        <div className="manage__links">
          {serviceCount === 0 ? (
            <Link className="text-link" to="/manage/services">
              Добавить услугу
            </Link>
          ) : null}
          {masterCount === 0 ? (
            <Link className="text-link" to="/manage/team">
              Добавить мастера
            </Link>
          ) : null}
        </div>
      ) : null}
    </>
  )
}

function trialEndingText(trialEnd: string | null | undefined, timeZone: string | undefined): string {
  if (!trialEnd || !timeZone) return 'Пробный период скоро закончится.'
  const when = formatVisitMoment(trialEnd, timeZone)
  return when ? `Пробный период заканчивается ${when}.` : 'Пробный период скоро закончится.'
}

function isDashboardShape(stats: DashboardStats): boolean {
  return (
    typeof stats.today_bookings === 'number' &&
    typeof stats.new_customers === 'number' &&
    typeof stats.occupancy_rate === 'number' &&
    (typeof stats.monthly_revenue === 'string' || typeof stats.monthly_revenue === 'number')
  )
}

function isSubscriptionShape(subscription: Subscription): boolean {
  return typeof subscription.status === 'string'
}

function itemCount(page: Page<unknown> | undefined): number | null {
  if (!page || !Array.isArray(page.items)) return null
  return page.items.length
}
