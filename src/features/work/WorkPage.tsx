import { Link } from 'react-router'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { DayPicker, type DayPickerClasses } from '@/features/work/DayPicker.tsx'
import { HoursBlock } from '@/features/work/today/HoursBlock.tsx'
import { useWorkDay, type WorkDay } from '@/features/work/today/useWorkDay.ts'
import { WorkBookings } from '@/features/work/today/WorkBookings.tsx'
import { useAuth } from '@/auth/AuthProvider.tsx'
import type { User } from '@/api/types.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import '@/features/visits/visits.css'
import './work.css'

const WORK_DAY: DayPickerClasses = { box: 'work__day', nav: 'work__day-nav', note: 'work__note' }

export function WorkPage() {
  const user = useAuth().user
  if (!user) return null
  if (!user.personnel_id) {
    return (
      <div className="work">
        <h1>Сегодня</h1>
        <p className="work__note">К аккаунту не привязан мастер, поэтому день визитов недоступен.</p>
      </div>
    )
  }
  return <MasterDay user={user} personnelId={user.personnel_id} />
}

/** The master's day: hours, the day's visits and finishing them. */
function MasterDay({ user, personnelId }: { user: User; personnelId: string }) {
  const work = useWorkDay(personnelId, user.organization_id ?? '')
  const { selected } = work
  return (
    <div className="work">
      <h1>Сегодня</h1>
      <DayBar work={work} />
      <Link className="button button--primary" to="/book">
        Записать клиента
      </Link>
      {selected ? <HoursBlock dayHours={work} day={selected} /> : null}
      <DayVisits work={work} user={user} personnelId={personnelId} />
    </div>
  )
}

function DayVisits({ work, user, personnelId }: { work: WorkDay; user: User; personnelId: string }) {
  const { organization, selected } = work
  return (
    <WorkBookings
      query={work.bookings}
      enabled={work.bounds !== null}
      day={selected}
      timeZone={work.timeZone}
      personnelId={personnelId}
      role={user.role}
      waiting={organization.isPending || (organization.isSuccess && selected === null)}
    />
  )
}

function DayBar({ work }: { work: WorkDay }) {
  const { organization, today, selected } = work
  if (organization.isPending) return <Skeleton height={44} width="220px" />
  const failed = organization.isError || (organization.isSuccess && !work.timeZone)
  if (failed) {
    const message = errorText(organization.error)
    return <RetryBlock className="work__list" message={message} onRetry={() => void organization.refetch()} />
  }
  if (!today || !selected) {
    return (
      <div className="work__list">
        <ErrorMessage>Часовой пояс организации неизвестен</ErrorMessage>
      </div>
    )
  }
  return <DayPicker day={selected} today={today} classes={WORK_DAY} onDay={work.setDay} />
}
