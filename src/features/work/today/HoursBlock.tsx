import type { DayHours } from '@/features/work/today/useWorkDay.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { exceptionText, weeklyHoursText } from '@/features/work/day.ts'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

/** Why the hours cannot be shown: a failed request or an answer that is not a list. */
function hoursProblem({ hours, exceptions }: DayHours): string | null {
  if (hours.isError) return errorText(hours.error)
  if (exceptions.isError) return errorText(exceptions.error)
  return hours.isSuccess || exceptions.isSuccess ? 'Сервер вернул непонятный ответ' : null
}

/** The day's working hours: the weekly schedule and any exception for this date. */
export function HoursBlock({ dayHours, day }: { dayHours: DayHours; day: string }) {
  const { hours, exceptions } = dayHours
  const pending = hours.isPending || exceptions.isPending
  const weekly = Array.isArray(hours.data) ? weeklyHoursText(hours.data, day) : null
  const exception = Array.isArray(exceptions.data) ? exceptionText(exceptions.data, day) : null
  const message = hoursProblem(dayHours)
  return (
    <section className="work__hours" aria-labelledby="work-hours-title">
      <h2 id="work-hours-title">Часы на этот день</h2>
      {pending ? <Skeleton height={48} /> : null}
      {!pending && (weekly === null || exception === null) && message ? (
        <RetryBlock message={message} onRetry={() => retryHours(dayHours)} />
      ) : null}
      {!pending && weekly !== null && exception !== null ? <HoursLines weekly={weekly} exception={exception} /> : null}
      <p className="work__note">График меняет администратор</p>
    </section>
  )
}

function retryHours({ hours, exceptions }: DayHours) {
  void hours.refetch()
  void exceptions.refetch()
}

function HoursLines({ weekly, exception }: { weekly: string; exception: string }) {
  return (
    <>
      <p>По графику: {weekly}</p>
      <p>Исключение: {exception}</p>
    </>
  )
}
