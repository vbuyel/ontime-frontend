import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import {
  createConnectOnboardingLink,
  createPaymentMethodSession,
  getConnectStatus,
  getSubscription,
  listInvoices,
  payInvoice,
} from '@/api/billing.ts'
import { getOrganization } from '@/api/organizations.ts'
import type { Invoice } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import {
  billingFailure,
  formatBillingMoment,
  overdueDeletion,
  overdueScale,
  readInvoices,
  readMonthQuote,
  readSubscription,
  subscriptionStatusView,
  type InvoiceView,
  type MonthQuote,
  type SubscriptionView,
} from '@/features/manage/billingView.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Status } from '@/ui/Status.tsx'
import './manage.css'

type ReturnKind = 'card' | 'connect' | 'refresh'

function readReturnKind(params: URLSearchParams): ReturnKind | null {
  if (params.get('payment_method') === 'saved') return 'card'
  if (params.get('done') === '1') return 'connect'
  if (params.get('refresh') === '1') return 'refresh'
  return null
}

export function BillingPage() {
  const auth = useAuth()
  const queryClient = useQueryClient()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const [returnKind] = useState(() => readReturnKind(params))
  const clearedReturn = useRef(false)
  const organizationId = auth.user?.organization_id ?? ''

  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  const subscription = useQuery({
    queryKey: ['billing', 'subscription'],
    retry: false,
    queryFn: ({ signal }) => getSubscription({ auth: true, signal }),
  })

  const invoices = useQuery({
    queryKey: ['billing', 'invoices'],
    retry: false,
    queryFn: ({ signal }) => listInvoices({ auth: true, signal }),
  })

  const connect = useQuery({
    queryKey: ['billing', 'connect'],
    retry: false,
    queryFn: ({ signal }) => getConnectStatus({ auth: true, signal }),
  })

  useEffect(() => {
    if (!returnKind || clearedReturn.current) return
    clearedReturn.current = true
    void queryClient.invalidateQueries({ queryKey: ['billing'] })
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('payment_method')
        next.delete('done')
        next.delete('refresh')
        return next
      },
      { replace: true },
    )
  }, [queryClient, returnKind, setParams])

  const anchor = location.hash.startsWith('#')
    ? location.hash.slice(1)
    : location.pathname === '/billing/connect'
      ? 'connect'
      : ''
  const anchorReady = !subscription.isPending && !invoices.isPending && !connect.isPending

  useEffect(() => {
    if (!anchor || !anchorReady) return
    document.getElementById(anchor)?.scrollIntoView({ block: 'start' })
  }, [anchor, anchorReady])

  const timeZone = organization.data?.timezone ?? null
  const zonePending = organizationId !== '' && organization.isPending
  const view = subscription.data ? readSubscription(subscription.data) : null
  const quote = subscription.data ? readMonthQuote(subscription.data) : null
  const invoiceRows = invoices.data ? readInvoices(invoices.data) : null

  return (
    <div className="manage">
      <h1>Подписка и выплаты</h1>
      <section id="subscription" className="manage__section manage__anchor" aria-label="Подписка">
        <h2>Подписка</h2>
        {returnKind === 'card' ? (
          <p className="manage__note" role="status">
            Возврат из привязки карты. Статус подписки обновлён.
          </p>
        ) : null}
        {subscription.isPending ? (
          <div className="manage__list" aria-busy="true" aria-label="Загружаем">
            <Skeleton height={20} />
            <Skeleton height={20} width="70%" />
            <Skeleton height={20} width="50%" />
          </div>
        ) : null}
        {subscription.isError ? (
          <div className="manage__list">
            <ErrorMessage>{errorText(subscription.error)}</ErrorMessage>
            <Button variant="normal" onClick={() => void subscription.refetch()}>
              Повторить
            </Button>
          </div>
        ) : null}
        {!subscription.isPending && !subscription.isError && !view ? (
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
        ) : null}
        {view ? (
          <SubscriptionFacts
            view={view}
            quote={quote}
            timeZone={timeZone}
            zonePending={zonePending}
            quoteMissing={subscription.isSuccess && quote === null}
          />
        ) : null}
        <OverdueScale currentPercent={view?.overdue ? view.penaltyPercentage : null} />
        <CardButton />
      </section>
      <section id="invoices" className="manage__section manage__anchor" aria-label="Счета">
        <h2>Счета</h2>
        <InvoiceList
          pending={invoices.isPending}
          failed={invoices.isError || (invoices.isSuccess && invoiceRows === null)}
          error={invoices.error}
          rows={invoiceRows}
          timeZone={timeZone}
          zonePending={zonePending}
          onRetry={() => void invoices.refetch()}
          onPaid={(invoice) => {
            queryClient.setQueryData<Invoice[]>(['billing', 'invoices'], (current) =>
              current?.map((item) => (item.id === invoice.id ? invoice : item)),
            )
            void queryClient.invalidateQueries({ queryKey: ['billing', 'invoices'] })
            void queryClient.invalidateQueries({ queryKey: ['billing', 'subscription'] })
          }}
        />
      </section>
      <section id="connect" className="manage__section manage__anchor" aria-label="Приём оплаты">
        <h2>Приём оплаты</h2>
        {returnKind === 'connect' ? (
          <p className="manage__note" role="status">
            Возврат из подключения выплат. Статус обновлён.
          </p>
        ) : null}
        {returnKind === 'refresh' ? (
          <p className="manage__note" role="status">
            Ссылка на подключение истекла. Нажмите «Подключить выплаты» ещё раз.
          </p>
        ) : null}
        {connect.isPending ? (
          <div className="manage__list" aria-busy="true" aria-label="Загружаем">
            <Skeleton height={20} />
            <Skeleton height={20} width="60%" />
          </div>
        ) : null}
        {connect.isError ? (
          <div className="manage__list">
            <ErrorMessage>{errorText(connect.error)}</ErrorMessage>
            <Button variant="normal" onClick={() => void connect.refetch()}>
              Повторить
            </Button>
          </div>
        ) : null}
        {!connect.isPending && !connect.isError && connect.data && !isConnectShape(connect.data) ? (
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
        ) : null}
        {connect.data && isConnectShape(connect.data) ? (
          <dl className="manage__facts">
            <dt>Подключено</dt>
            <dd>{connect.data.connected ? 'Да' : 'Нет'}</dd>
            <dt>Оплаты клиентов</dt>
            <dd>{connect.data.charges_enabled ? 'Идут' : 'Не идут'}</dd>
            <dt>Выплаты организации</dt>
            <dd>{connect.data.payouts_enabled ? 'Идут' : 'Не идут'}</dd>
          </dl>
        ) : null}
        <ConnectButton />
      </section>
    </div>
  )
}

function SubscriptionFacts({
  view,
  quote,
  quoteMissing,
  timeZone,
  zonePending,
}: {
  view: SubscriptionView
  quote: MonthQuote | null
  quoteMissing: boolean
  timeZone: string | null
  zonePending: boolean
}) {
  const status = subscriptionStatusView[view.status]
  const penaltyMoney = view.penaltyAmount ? formatMoney(view.penaltyAmount, quote?.currency ?? null) : null

  return (
    <>
      <dl className="manage__facts">
        <dt>Статус</dt>
        <dd>
          <Status tone={status.tone}>{status.label}</Status>
        </dd>
        <dt>Конец пробного периода</dt>
        <dd>{formatBillingMoment(view.trialEnd, timeZone, zonePending)}</dd>
        <dt>Дней просрочки</dt>
        <dd>{view.daysOverdue}</dd>
        <dt>Надбавка</dt>
        <dd>{view.penaltyPercentage}%</dd>
        {penaltyMoney ? (
          <>
            <dt>Сумма надбавки</dt>
            <dd>{penaltyMoney}</dd>
          </>
        ) : null}
        {view.daysUntilDeletion !== null ? (
          <>
            <dt>До удаления</dt>
            <dd>{view.daysUntilDeletion} дн.</dd>
          </>
        ) : null}
      </dl>
      {quote ? (
        <>
          <h3 className="manage__subhead">Месяц</h3>
          <dl className="manage__facts">
            {quote.lines.map((line) => (
              <Fact key={line.label} label={line.label}>
                {line.text}
              </Fact>
            ))}
            <dt>Итог</dt>
            <dd>{quote.total}</dd>
          </dl>
        </>
      ) : null}
      {quoteMissing ? <p className="manage__note">Суммы месяца в ответе сервера не пришли.</p> : null}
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

function CardButton() {
  const [failure, setFailure] = useState<string | null>(null)
  const session = useMutation({
    mutationFn: () => createPaymentMethodSession({ auth: true }),
    onSuccess: ({ url }) => {
      if (!isHttpUrl(url)) {
        setFailure('Не удалось открыть привязку карты')
        return
      }
      window.location.assign(url)
    },
    onError: (error) => {
      setFailure(billingFailure(error))
    },
  })

  return (
    <div className="manage__list">
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <Button
        variant="primary"
        disabled={session.isPending}
        aria-busy={session.isPending || undefined}
        onClick={() => {
          setFailure(null)
          session.mutate()
        }}
      >
        {session.isPending ? 'Открываем привязку…' : 'Привязать карту'}
      </Button>
    </div>
  )
}

function ConnectButton() {
  const [failure, setFailure] = useState<string | null>(null)
  const session = useMutation({
    mutationFn: () => createConnectOnboardingLink({ auth: true }),
    onSuccess: ({ url }) => {
      if (!isHttpUrl(url)) {
        setFailure('Не удалось открыть подключение выплат')
        return
      }
      window.location.assign(url)
    },
    onError: (error) => {
      setFailure(billingFailure(error))
    },
  })

  return (
    <div className="manage__list">
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <Button
        variant="primary"
        disabled={session.isPending}
        aria-busy={session.isPending || undefined}
        onClick={() => {
          setFailure(null)
          session.mutate()
        }}
      >
        {session.isPending ? 'Открываем подключение…' : 'Подключить выплаты'}
      </Button>
    </div>
  )
}

function InvoiceList({
  pending,
  failed,
  error,
  rows,
  timeZone,
  zonePending,
  onRetry,
  onPaid,
}: {
  pending: boolean
  failed: boolean
  error: unknown
  rows: InvoiceView[] | null
  timeZone: string | null
  zonePending: boolean
  onRetry: () => void
  onPaid: (invoice: Invoice) => void
}) {
  const [payingId, setPayingId] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null)
  const [paidNote, setPaidNote] = useState<string | null>(null)
  const pay = useMutation({
    mutationFn: (id: string) => payInvoice(id, { auth: true }),
    onSuccess: (invoice) => {
      setPayingId(null)
      setFailure(null)
      setPaidNote(invoice.status === 'paid' ? 'Счёт оплачен.' : 'Статус счёта обновлён.')
      onPaid(invoice)
    },
    onError: (payError, id) => {
      setPayingId(null)
      setPaidNote(null)
      setFailure({ id, text: billingFailure(payError) })
    },
  })

  if (pending) {
    return (
      <div className="manage__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={88} />
        <Skeleton height={88} />
      </div>
    )
  }
  if (failed) {
    return (
      <div className="manage__list">
        <ErrorMessage>{error ? errorText(error) : 'Сервер вернул непонятный ответ'}</ErrorMessage>
        <Button variant="normal" onClick={onRetry}>
          Повторить
        </Button>
      </div>
    )
  }
  if (!rows || rows.length === 0) {
    return <EmptyState title="Счетов пока нет" />
  }

  return (
    <div className="manage__list">
      {paidNote ? (
        <p className="manage__note" role="status">
          {paidNote}
        </p>
      ) : null}
      {rows.map((invoice) => (
        <ListCard key={invoice.id} title={invoice.period} meta={invoice.total}>
          <Status tone={invoice.statusTone}>{invoice.statusLabel}</Status>
          {invoice.penaltyPercentage > 0 ? (
            <span className="visit-row__line">Надбавка {invoice.penaltyPercentage}%</span>
          ) : null}
          {invoice.dueAt ? (
            <span className="visit-row__line">
              Срок: {formatBillingMoment(invoice.dueAt, timeZone, zonePending)}
            </span>
          ) : null}
          {invoice.paidAt ? (
            <span className="visit-row__line">
              Оплачен: {formatBillingMoment(invoice.paidAt, timeZone, zonePending)}
            </span>
          ) : null}
          {failure?.id === invoice.id ? <ErrorMessage>{failure.text}</ErrorMessage> : null}
          {invoice.payable ? (
            <div className="visit-row__action">
              <Button
                variant="primary"
                disabled={payingId !== null}
                aria-busy={payingId === invoice.id || undefined}
                onClick={() => {
                  setPaidNote(null)
                  setFailure(null)
                  setPayingId(invoice.id)
                  pay.mutate(invoice.id)
                }}
              >
                {payingId === invoice.id ? 'Оплачиваем…' : 'Оплатить счёт'}
              </Button>
            </div>
          ) : null}
        </ListCard>
      ))}
    </div>
  )
}

function isConnectShape(status: { connected: unknown; charges_enabled: unknown; payouts_enabled: unknown }): boolean {
  return (
    typeof status.connected === 'boolean' &&
    typeof status.charges_enabled === 'boolean' &&
    typeof status.payouts_enabled === 'boolean'
  )
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}
