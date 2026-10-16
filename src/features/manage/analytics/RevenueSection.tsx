import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/api/analytics.ts'
import { formatReportDay, isYearMonth, readRevenue, type RevenueView } from '@/features/manage/analytics.ts'
import { ReportState } from '@/features/manage/analytics/ReportState.tsx'
import { Stat } from '@/features/manage/parts.tsx'
import { formatMoney } from '@/features/visits/format.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { TextField } from '@/ui/TextField.tsx'

function useRevenue(month: string) {
  return useQuery({
    queryKey: ['analytics', 'revenue', month],
    enabled: isYearMonth(month),
    retry: false,
    queryFn: ({ signal }) => analyticsApi.getRevenue({ month }, { auth: true, signal }),
  })
}

export function RevenueSection({ month, onMonth }: { month: string; onMonth: (month: string) => void }) {
  const revenue = useRevenue(month)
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
      <ReportState query={revenue} readable={view !== null} />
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
      <RevenueRows emptyTitle="Нет выручки по услугам" currency={view.currency} rows={serviceRows(view)} />
      <h2 className="manage__subhead">По дням</h2>
      <RevenueRows emptyTitle="Нет выручки по дням" currency={view.currency} rows={dayRows(view)} />
    </>
  )
}

type RevenueRow = { key: string; title: string; revenue: string | number; bookings: number }

function serviceRows(view: RevenueView): RevenueRow[] {
  return view.services.map((row) => ({
    key: row.service_id,
    title: row.service_name.trim() || 'Услуга',
    revenue: row.revenue,
    bookings: row.bookings,
  }))
}

function dayRows(view: RevenueView): RevenueRow[] {
  return view.days.map((row) => ({
    key: row.date,
    title: formatReportDay(row.date),
    revenue: row.revenue,
    bookings: row.bookings,
  }))
}

type RevenueRowsProps = { emptyTitle: string; currency: string | null; rows: RevenueRow[] }

function RevenueRows({ emptyTitle, currency, rows }: RevenueRowsProps) {
  if (rows.length === 0) return <EmptyState title={emptyTitle} />
  return (
    <div className="manage__list">
      {rows.map((row) => (
        <ListCard key={row.key} title={row.title} meta={formatMoney(String(row.revenue), currency)}>
          <span className="visit-row__line">Записей: {row.bookings}</span>
        </ListCard>
      ))}
    </div>
  )
}
