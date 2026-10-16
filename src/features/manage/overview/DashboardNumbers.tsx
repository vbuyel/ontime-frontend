import type { DashboardStats } from '@/api/types.ts'
import { occupancyLabel } from '@/features/manage/model.ts'
import type { Overview } from '@/features/manage/overview/useOverview.ts'
import { Stat } from '@/features/manage/parts.tsx'
import { formatMoney } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

function isDashboardShape(stats: DashboardStats): boolean {
  return (
    typeof stats.today_bookings === 'number' &&
    typeof stats.new_customers === 'number' &&
    typeof stats.occupancy_rate === 'number' &&
    (typeof stats.monthly_revenue === 'string' || typeof stats.monthly_revenue === 'number')
  )
}

/** Today's bookings, the month's revenue, new clients and occupancy. */
export function DashboardNumbers({ overview }: { overview: Overview }) {
  const { dashboard } = overview
  const stats = dashboard.data
  if (dashboard.isPending) return <LoadingBlock className="manage__stats" bars={[88, 88, 88, 88]} />
  if (dashboard.isError || !stats || !isDashboardShape(stats)) {
    const message = dashboard.isError ? errorText(dashboard.error) : 'Сервер вернул непонятный ответ'
    return <RetryBlock className="manage__list" message={message} onRetry={() => void dashboard.refetch()} />
  }
  const revenue = formatMoney(String(stats.monthly_revenue), stats.currency?.trim() || null)
  return (
    <section className="manage__stats" aria-label="Сводка">
      <Stat label="Записи сегодня" value={String(stats.today_bookings)} />
      <Stat label="Выручка месяца" value={revenue} />
      <Stat label="Новые клиенты" value={String(stats.new_customers)} />
      <Stat label="Загрузка" value={occupancyLabel(stats.occupancy_rate)} />
    </section>
  )
}
