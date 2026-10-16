import { useState } from 'react'
import { salonDay } from '@/features/booking/time.ts'
import { useOwnOrganization } from '@/features/common/useOrganization.ts'
import { monthOfDay, monthSpan } from '@/features/manage/analytics.ts'
import { BookingsSection } from '@/features/manage/analytics/BookingsSection.tsx'
import { RevenueSection } from '@/features/manage/analytics/RevenueSection.tsx'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './manage.css'

/** The month and the period start at the salon's current month until the owner picks others. */
function useReportPeriods(timeZone: string | undefined) {
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const defaultMonth = today ? monthOfDay(today) : null
  const defaultSpan = defaultMonth ? monthSpan(defaultMonth) : null
  const [month, setMonth] = useState<string | null>(null)
  const [from, setFrom] = useState<string | null>(null)
  const [to, setTo] = useState<string | null>(null)
  return {
    month: month ?? defaultMonth,
    from: from ?? defaultSpan?.from ?? null,
    to: to ?? defaultSpan?.to ?? null,
    setMonth,
    setFrom,
    setTo,
  }
}

export function AnalyticsPage() {
  const { organizationId, organization } = useOwnOrganization()
  const timeZone = organization.data?.timezone
  const periods = useReportPeriods(timeZone)
  const { month, from, to } = periods
  return (
    <div className="manage">
      <h1>Аналитика</h1>
      {organization.isPending || organizationId === '' ? <Skeleton height={44} width="220px" /> : null}
      {organization.isError || (organization.isSuccess && !timeZone) ? <ZoneError organization={organization} /> : null}
      {month && from && to ? (
        <>
          <RevenueSection month={month} onMonth={periods.setMonth} />
          <BookingsSection from={from} to={to} onFrom={periods.setFrom} onTo={periods.setTo} />
        </>
      ) : null}
    </div>
  )
}

function ZoneError({ organization }: { organization: ReturnType<typeof useOwnOrganization>['organization'] }) {
  const message = organization.error ? errorText(organization.error) : 'Часовой пояс организации неизвестен'
  return <RetryBlock className="manage__list" message={message} onRetry={() => void organization.refetch()} />
}
