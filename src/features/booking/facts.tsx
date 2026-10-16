import { useEffect, useState } from 'react'
import type { Booking } from '@/api/types.ts'
import { formatRemaining } from '@/features/booking/time.ts'
import { formatMoney, formatVisitMoment } from '@/features/visits/format.ts'

export function MoneyFacts({ booking, currency }: { booking: Booking; currency: string | null }) {
  const isPrepaid = booking.payment_type === 'prepaid'
  return (
    <dl className="book-facts">
      <dt>Оплата</dt>
      <dd>{isPrepaid ? 'Онлайн со сплитом' : 'Комиссия онлайн, услуга в организации'}</dd>
      <dt>Услуга</dt>
      <dd>{formatMoney(booking.service_amount, currency)}</dd>
      <dt>Комиссия</dt>
      <dd>{formatMoney(booking.platform_fee_amount, currency)}</dd>
      <dt>Онлайн</dt>
      <dd><strong>{formatMoney(booking.total_amount, currency)}</strong></dd>
      <dt>В организации</dt>
      <dd>{isPrepaid ? '0.00 BYN' : formatMoney(booking.service_amount, currency)}</dd>
    </dl>
  )
}

export function HoldClock({ until, timeZone }: { until: string | null; timeZone: string }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  if (!until) return <p className="book__note">Срок подтверждения заявки не пришёл от организации.</p>

  const left = formatRemaining(until, now)
  const absolute = formatVisitMoment(until, timeZone)

  return (
    <div className="book__stack">
      <p className="book__note">
        {left && left !== '0:00' ? `Время на подтверждение заявки: ${left}` : 'Время на подтверждение заявки вышло'}
      </p>
      {absolute ? <p className="book__note">До {absolute}</p> : null}
    </div>
  )
}
