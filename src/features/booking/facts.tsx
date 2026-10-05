import { useEffect, useState } from 'react'
import type { Booking } from '@/api/types.ts'
import { formatRemaining } from '@/features/booking/time.ts'
import { formatMoney, formatVisitMoment } from '@/features/visits/format.ts'

export function MoneyFacts({ booking, currency }: { booking: Booking; currency: string | null }) {
  return (
    <dl className="book-facts">
      <dt>Услуга</dt>
      <dd>{formatMoney(booking.service_amount, currency)}</dd>
      <dt>Комиссия</dt>
      <dd>{formatMoney(booking.platform_fee_amount, currency)}</dd>
      <dt>Стоимость услуги</dt>
      <dd>{formatMoney(booking.total_amount, currency)}</dd>
    </dl>
  )
}

export function HoldClock({ until, timeZone }: { until: string | null; timeZone: string }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  if (!until) return <p className="book__note">Срок холда не пришёл от организации.</p>

  const left = formatRemaining(until, now)
  const absolute = formatVisitMoment(until, timeZone)

  return (
    <div className="book__stack">
      <p className="book__note">{left && left !== '0:00' ? `Холд держится ещё ${left}` : 'Время холда вышло'}</p>
      {absolute ? <p className="book__note">До {absolute}</p> : null}
    </div>
  )
}
