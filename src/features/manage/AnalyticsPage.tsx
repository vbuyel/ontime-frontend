import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getBookingsReport, getRevenue } from '@/api/analytics.ts'
import { getOrganization } from '@/api/organizations.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { salonDay } from '@/features/booking/time.ts'
import {
  bookingPeriodError,
  formatReportDay,
  isYearMonth,
  monthOfDay,
  monthSpan,
  readBookings,
  readRevenue,
  type BookingsView,
  type RevenueView,
} from '@/features/manage/analytics.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { isCalendarDay } from '@/features/work/day.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { bookingStatuses } from '@/ui/Status.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './manage.css'

export function AnalyticsPage() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const organization = useQuery({
    queryKey: ['organization', organizationId],
    enabled: organizationId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(organizationId, { signal }),
  })

  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const defaultMonth = today ? monthOfDay(today) : null
  const defaultSpan = defaultMonth ? monthSpan(defaultMonth) : null
  const [month, setMonth] = useState<string | null>(null)
  const [from, setFrom] = useState<string | null>(null)
  const [to, setTo] = useState<string | null>(null)
  const monthValue = month ?? defaultMonth
  const fromValue = from ?? defaultSpan?.from ?? null
  const toValue = to ?? defaultSpan?.to ?? null
  const zonePending = organization.isPending || organizationId === ''
  const zoneFailed = organization.isError || (organization.isSuccess && !timeZone)

  return (
    <div className="manage">
      <h1>Аналитика</h1>
      {zonePending ? <Skeleton height={44} width="220px" /> : null}
      {zoneFailed ? (
        <div className="manage__list">
          <ErrorMessage>
            {organization.error ? errorText(organization.error) : 'Часовой пояс организации неизвестен'}
          </ErrorMessage>
          <Button variant="normal" onClick={() => void organization.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {monthValue && fromValue && toValue ? (
        <>
          <RevenueSection month={monthValue} onMonth={setMonth} />
          <BookingsSection from={fromValue} to={toValue} onFrom={setFrom} onTo={setTo} />
        </>
      ) : null}
    </div>
  )
}

function RevenueSection({ month, onMonth }: { month: string; onMonth: (month: string) => void }) {
  const revenue = useQuery({
    queryKey: ['analytics', 'revenue', month],
    enabled: isYearMonth(month),
    retry: false,
    queryFn: ({ signal }) => getRevenue({ month }, { auth: true, signal }),
  })
  const view = revenue.data ? readRevenue(revenue.data) : null

  return (
    <section className="manage__section" aria-label="Выручка">
      <h2>Выручка</h2>
      <TextField
        label="Месяц"
        type="month"
        value={month}
        hint="В часовом поясе организации."
        onChange={(event) => {
          if (isYearMonth(event.target.value)) onMonth(event.target.value)
        }}
      />
      <ReportState
        pending={revenue.isPending}
        failed={revenue.isError || (revenue.isSuccess && !view)}
        error={revenue.error}
        onRetry={() => void revenue.refetch()}
      />
      {view ? <RevenueBody view={view} /> : null}
    </section>
  )
}

function RevenueBody({ view }: { view: RevenueView }) {
  const currencyNote = view.currency
    ? `Валюта одна — доминирующая в этом ответе: ${view.currency}.`
    : 'Валюта одна — доминирующая в этом ответе.'

  return (
    <>
      <div className="manage__stats manage__stats--single" aria-label="Сумма месяца">
        <Stat label="Сумма" value={formatMoney(view.total, view.currency)} />
      </div>
      <p className="manage__note">{currencyNote}</p>
      {view.empty ? <p className="manage__note">В этом месяце завершённых визитов нет.</p> : null}
      <h2 className="manage__subhead">По услугам</h2>
      {view.services.length === 0 ? (
        <EmptyState title="Нет выручки по услугам" />
      ) : (
        <div className="manage__list">
          {view.services.map((row) => (
            <ListCard
              key={row.service_id}
              title={row.service_name.trim() || 'Услуга'}
              meta={formatMoney(String(row.revenue), view.currency)}
            >
              <span className="visit-row__line">Записей: {row.bookings}</span>
            </ListCard>
          ))}
        </div>
      )}
      <h2 className="manage__subhead">По дням</h2>
      {view.days.length === 0 ? (
        <EmptyState title="Нет выручки по дням" />
      ) : (
        <div className="manage__list">
          {view.days.map((row) => (
            <ListCard
              key={row.date}
              title={formatReportDay(row.date)}
              meta={formatMoney(String(row.revenue), view.currency)}
            >
              <span className="visit-row__line">Записей: {row.bookings}</span>
            </ListCard>
          ))}
        </div>
      )}
    </>
  )
}

function BookingsSection({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string
  to: string
  onFrom: (day: string) => void
  onTo: (day: string) => void
}) {
  const periodError = bookingPeriodError(from, to)
  const bookings = useQuery({
    queryKey: ['analytics', 'bookings', from, to],
    enabled: periodError === null,
    retry: false,
    queryFn: ({ signal }) => getBookingsReport({ from_date: from, to_date: to }, { auth: true, signal }),
  })
  const view = periodError === null && bookings.data ? readBookings(bookings.data) : null

  return (
    <section className="manage__section" aria-label="Записи">
      <h2>Записи</h2>
      <div className="manage__filters manage__filters--top">
        <TextField
          label="С"
          type="date"
          value={from}
          onChange={(event) => {
            if (isCalendarDay(event.target.value)) onFrom(event.target.value)
          }}
        />
        <TextField
          label="По"
          type="date"
          value={to}
          hint="Период не длиннее 366 дней."
          error={periodError ?? undefined}
          onChange={(event) => {
            if (isCalendarDay(event.target.value)) onTo(event.target.value)
          }}
        />
      </div>
      {periodError ? null : (
        <ReportState
          pending={bookings.isPending}
          failed={bookings.isError || (bookings.isSuccess && !view)}
          error={bookings.error}
          onRetry={() => void bookings.refetch()}
        />
      )}
      {view ? <BookingsBody view={view} /> : null}
    </section>
  )
}

function BookingsBody({ view }: { view: BookingsView }) {
  return (
    <>
      <div className="manage__stats" aria-label="Статусы записей">
        <Stat label="Всего" value={String(view.total)} />
        {view.counts.map((count) => (
          <Stat key={count.code} label={bookingStatuses[count.code].label} value={String(count.value)} />
        ))}
      </div>
      {view.empty ? <p className="manage__note">За этот период записей нет.</p> : null}
    </>
  )
}

function ReportState({
  pending,
  failed,
  error,
  onRetry,
}: {
  pending: boolean
  failed: boolean
  error: unknown
  onRetry: () => void
}) {
  if (pending) {
    return (
      <div className="manage__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={88} />
        <Skeleton height={72} />
      </div>
    )
  }
  if (!failed) return null
  return (
    <div className="manage__list">
      <ErrorMessage>{error ? errorText(error) : 'Сервер вернул непонятный ответ'}</ErrorMessage>
      <Button variant="normal" onClick={onRetry}>
        Повторить
      </Button>
    </div>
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
