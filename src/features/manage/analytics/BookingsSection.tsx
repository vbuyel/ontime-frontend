import { useQuery } from '@tanstack/react-query'
import { analyticsApi } from '@/api/analytics.ts'
import { bookingPeriodError, readBookings, type BookingsView } from '@/features/manage/analytics.ts'
import { ReportState } from '@/features/manage/analytics/ReportState.tsx'
import { Stat } from '@/features/manage/parts.tsx'
import { DayField } from '@/features/work/DayPicker.tsx'
import { bookingStatuses } from '@/ui/Status.tsx'

type BookingsSectionProps = {
  from: string
  to: string
  onFrom: (day: string) => void
  onTo: (day: string) => void
}

function useBookingsReport(from: string, to: string, valid: boolean) {
  return useQuery({
    queryKey: ['analytics', 'bookings', from, to],
    enabled: valid,
    retry: false,
    queryFn: ({ signal }) => analyticsApi.getBookingsReport({ from_date: from, to_date: to }, { auth: true, signal }),
  })
}

export function BookingsSection(props: BookingsSectionProps) {
  const periodError = bookingPeriodError(props.from, props.to)
  const bookings = useBookingsReport(props.from, props.to, periodError === null)
  const view = periodError === null && bookings.data ? readBookings(bookings.data) : null
  return (
    <section className="manage__section" aria-label="Записи">
      <h2>Записи</h2>
      <PeriodFields {...props} periodError={periodError} />
      {periodError ? null : <ReportState query={bookings} readable={view !== null} />}
      {view ? <BookingsBody view={view} /> : null}
    </section>
  )
}

function PeriodFields({ from, to, onFrom, onTo, periodError }: BookingsSectionProps & { periodError: string | null }) {
  return (
    <div className="manage__filters manage__filters--top">
      <DayField label="С" value={from} onDay={onFrom} />
      <DayField
        label="По"
        value={to}
        hint="Период не длиннее 366 дней."
        error={periodError ?? undefined}
        onDay={onTo}
      />
    </div>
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
