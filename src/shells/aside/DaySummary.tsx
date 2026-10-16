import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { analyticsApi } from '@/api/analytics.ts'
import type { DashboardStats } from '@/api/types.ts'
import { occupancyLabel } from '@/features/manage/model.ts'
import { formatMoney } from '@/features/visits/format.ts'
import { Skeleton } from '@/ui/Skeleton.tsx'

function useDashboard(enabled: boolean) {
  return useQuery({
    queryKey: ['analytics', 'dashboard'],
    enabled,
    retry: false,
    staleTime: 30_000,
    queryFn: ({ signal }) => analyticsApi.getDashboard({ auth: true, signal }),
  })
}

/** Today's figures for the organization owner. */
export function DaySummary({ enabled }: { enabled: boolean }) {
  const dashboard = useDashboard(enabled)
  return (
    <section className="side-aside__section" aria-label="Сводка показателей">
      <div className="side-aside__section-header">
        <span className="side-aside__section-title">Сводка за день</span>
        <Link to="/manage/analytics" className="side-aside__section-link">
          Аналитика
        </Link>
      </div>
      <SummaryBody pending={dashboard.isPending} stats={dashboard.data} />
    </section>
  )
}

function SummaryBody({ pending, stats }: { pending: boolean; stats: DashboardStats | undefined }) {
  if (pending) return <PendingStats />
  if (stats && isStatsValid(stats)) return <StatsGrid stats={stats} />
  return (
    <div className="side-aside__stats-grid">
      <Stat value="0" label="Записи сегодня" />
      <Stat value="0 BYN" label="Выручка месяца" />
    </div>
  )
}

function PendingStats() {
  return (
    <div className="side-aside__stats-grid" aria-busy="true">
      <Skeleton height={56} />
      <Skeleton height={56} />
      <Skeleton height={56} />
      <Skeleton height={56} />
    </div>
  )
}

function StatsGrid({ stats }: { stats: DashboardStats }) {
  const revenue = formatMoney(String(stats.monthly_revenue), stats.currency?.trim() || null)
  return (
    <div className="side-aside__stats-grid">
      <Stat value={stats.today_bookings} label="Записи сегодня" />
      <Stat value={revenue} label="Выручка месяца" />
      <Stat value={stats.new_customers} label="Новые клиенты" />
      <Stat value={occupancyLabel(stats.occupancy_rate)} label="Загрузка" />
    </div>
  )
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <article className="side-aside__stat">
      <span className="side-aside__stat-value">{value}</span>
      <span className="side-aside__stat-label">{label}</span>
    </article>
  )
}

function isStatsValid(stats: DashboardStats): boolean {
  return (
    typeof stats.today_bookings === 'number' &&
    typeof stats.new_customers === 'number' &&
    typeof stats.occupancy_rate === 'number' &&
    (typeof stats.monthly_revenue === 'string' || typeof stats.monthly_revenue === 'number')
  )
}
