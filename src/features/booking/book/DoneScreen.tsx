import { Link } from 'react-router'
import type { Booking, Service } from '@/api/types.ts'
import { BookFrame } from '@/features/booking/book/frame.tsx'
import { whatHappensNext } from '@/features/booking/copy.ts'
import { HoldClock, MoneyFacts } from '@/features/booking/facts.tsx'
import { isPaymentType } from '@/features/booking/query.ts'
import { formatVisitMoment, isBookingStatus, moscowTimeZone, visitCurrency } from '@/features/visits/format.ts'
import { BookingStatus, Status } from '@/ui/Status.tsx'

/** The admin confirms a held booking by a deadline in Moscow time. */
export function MoscowDeadline({ booking }: { booking: Booking }) {
  const deadline = formatVisitMoment(booking.confirm_until_msk ?? booking.held_until ?? '', moscowTimeZone)
  if (!deadline) return <p className="book__note">Срок подтверждения по Москве не пришёл от организации.</p>
  return <p className="book__note">Подтвердить до {deadline} по Москве</p>
}

type DoneScreenProps = {
  booking: Booking
  timeZone: string
  service: Service | undefined
  showMoscowDeadline: boolean
}

export function DoneScreen({ booking, timeZone, service, showMoscowDeadline }: DoneScreenProps) {
  const paymentType = isPaymentType(booking.payment_type) ? booking.payment_type : null
  const held = booking.status === 'held'
  return (
    <BookFrame>
      <h2>Готово</h2>
      <StatusBadge booking={booking} />
      {held ? <HoldClock until={booking.held_until} timeZone={timeZone} /> : null}
      {showMoscowDeadline && held ? <MoscowDeadline booking={booking} /> : null}
      <MoneyFacts booking={booking} currency={visitCurrency(booking.currency, service?.currency)} />
      <p className="book__note">
        {paymentType ? whatHappensNext(paymentType) : 'Запись ждёт подтверждения администратора.'}
      </p>
      <Link className="button button--primary" to={`/visits/${booking.id}`}>
        Открыть визит
      </Link>
    </BookFrame>
  )
}

function StatusBadge({ booking }: { booking: Booking }) {
  if (isBookingStatus(booking.status)) return <BookingStatus code={booking.status} />
  return <Status tone="pending">Неизвестный статус</Status>
}
