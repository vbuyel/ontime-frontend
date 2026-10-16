import { useInfiniteQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { uniquePageItems } from '@/api/pages.ts'
import { personnelApi } from '@/api/personnel.ts'
import type { BookingStatus } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { salonDay } from '@/features/booking/time.ts'
import { weekRange } from '@/features/manage/model.ts'
import { DaySchedule } from '@/features/manage/schedule/DaySchedule.tsx'
import { PeriodSchedule, type PeriodFilters } from '@/features/manage/schedule/PeriodSchedule.tsx'
import type { MasterChoice } from '@/features/manage/schedule/shared.tsx'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Tabs } from '@/ui/Tabs.tsx'
import './manage.css'
import { useOrganization } from '@/features/common/useOrganization.ts'

type ScheduleMode = 'day' | 'period'


function useAllPersonnel() {
  return useInfiniteQuery({
    queryKey: ['personnel', 'organization'],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => personnelApi.list({ cursor: pageParam, limit: 50 }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })
}

/** Day and period start empty and are set to today / this week once the salon's zone is known. */
function useScheduleDays(today: string | null) {
  const [day, setDay] = useState<string | null>(null)
  const [fromDay, setFromDay] = useState<string | null>(null)
  const [toDay, setToDay] = useState<string | null>(null)
  useEffect(() => {
    if (!today) return
    const week = weekRange(today)
    setDay((current) => current ?? today)
    setFromDay((current) => current ?? week.from)
    setToDay((current) => current ?? week.to)
  }, [today])
  return { day, setDay, fromDay, setFromDay, toDay, setToDay }
}

function usePeriodFilters(days: ReturnType<typeof useScheduleDays>): PeriodFilters {
  const [statuses, setStatuses] = useState<BookingStatus[]>([])
  return {
    fromDay: days.fromDay,
    toDay: days.toDay,
    statuses,
    onFrom: days.setFromDay,
    onTo: days.setToDay,
    onStatuses: setStatuses,
  }
}

/** Each tab keeps its own master filter. */
function useMasterChoices() {
  const personnel = useAllPersonnel()
  const masters = uniquePageItems(personnel)
  const [dayMaster, setDayMaster] = useState('')
  const [periodMaster, setPeriodMaster] = useState('')
  const day: MasterChoice = { masters, personnel, masterId: dayMaster, onMaster: setDayMaster }
  const period: MasterChoice = { masters, personnel, masterId: periodMaster, onMaster: setPeriodMaster }
  return { day, period }
}

export function SchedulePage() {
  const organizationId = useAuth().user?.organization_id ?? ''
  const organization = useOrganization(organizationId)
  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  return (
    <div className="manage">
      <h1>Расписание</h1>
      <Link className="button button--primary" to="/book">
        Новая запись
      </Link>
      <ZoneState organization={organization} organizationId={organizationId} />
      <ScheduleTabs timeZone={timeZone} today={today} />
    </div>
  )
}

function asMode(id: string): ScheduleMode | null {
  return id === 'day' || id === 'period' ? id : null
}

type ScheduleTabsProps = { timeZone: string | undefined; today: string | null }

/** The hooks run before the zone is known so that the chosen filters survive its loading. */
function ScheduleTabs({ timeZone, today }: ScheduleTabsProps) {
  const [mode, setMode] = useState<ScheduleMode>('day')
  const days = useScheduleDays(today)
  const filters = usePeriodFilters(days)
  const masters = useMasterChoices()
  if (!timeZone || !today) return null
  const dayView = (
    <DaySchedule day={days.day} today={today} timeZone={timeZone} master={masters.day} onDay={days.setDay} />
  )
  const periodView = <PeriodSchedule filters={filters} timeZone={timeZone} master={masters.period} />
  const tabs = [
    { id: 'day', label: 'День', content: dayView },
    { id: 'period', label: 'Период', content: periodView },
  ]
  return <Tabs label="Расписание" value={mode} onValueChange={(id) => setMode(asMode(id) ?? mode)} tabs={tabs} />
}

type ZoneStateProps = { organization: ReturnType<typeof useOrganization>; organizationId: string }

/** The schedule needs the organization's time zone; this shows its loading or failure. */
function ZoneState({ organization, organizationId }: ZoneStateProps) {
  if (organization.isPending || organizationId === '') return <Skeleton height={44} width="220px" />
  const failed = organization.isError || (organization.isSuccess && !organization.data?.timezone)
  if (!failed) return null
  const error = organization.error
  const message = error ? errorText(error) : 'Часовой пояс организации неизвестен'
  return <RetryBlock className="manage__list" message={message} onRetry={() => void organization.refetch()} />
}
