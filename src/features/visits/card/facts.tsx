import type { Booking } from '@/api/types.ts'
import { Fact, NamedValue, ZoneValue } from '@/features/visits/card/parts.tsx'
import type { VisitFacts } from '@/features/visits/FactLines.tsx'
import {
  cancellationReasonLabel,
  cancelledByLabel,
  formatMoney,
  formatVisitInterval,
  formatVisitMoment,
  moscowTimeZone,
  paymentLabel,
  prepaymentNote,
  visitCurrency,
} from '@/features/visits/format.ts'

/** The salon's zone and how to show a moment in it. */
export function zoneOf(facts: VisitFacts) {
  const timeZone = facts.organization.data?.timezone
  const pending = facts.organization.isPending
  const failed = facts.organization.isError || (!pending && !timeZone)
  const moment = (iso: string) => (timeZone ? formatVisitMoment(iso, timeZone) : null)
  return { timeZone, pending, failed, moment }
}

export type Zone = ReturnType<typeof zoneOf>

type FactsProps = { booking: Booking; facts: VisitFacts; zone: Zone }

export function WhoFacts({ booking, facts, zone }: FactsProps) {
  const interval = zone.timeZone ? formatVisitInterval(booking.start, booking.end, zone.timeZone) : null
  return (
    <>
      <Fact label="Время">
        <ZoneValue pending={zone.pending} failed={zone.failed} text={interval} />
      </Fact>
      <Fact label="Услуга">
        <NamedValue query={facts.service} value={facts.service.data?.name} missing="Услуга недоступна" />
      </Fact>
      <Fact label="Мастер">
        <NamedValue query={facts.personnel} value={facts.personnel.data?.name} missing="Мастер недоступен" />
      </Fact>
    </>
  )
}

export function MoneyFacts({ booking, facts }: Omit<FactsProps, 'zone'>) {
  const currency = visitCurrency(booking.currency, facts.service.data?.currency)
  return (
    <>
      <Fact label="Оплата">{paymentLabel(booking.payment_type)}</Fact>
      <Fact label="Комиссия">{formatMoney(booking.platform_fee_amount, currency)}</Fact>
      <Fact label="Стоимость услуги">{formatMoney(booking.total_amount, currency)}</Fact>
      {booking.status === 'held' || booking.status === 'confirmed' ? (
        <Fact label="Когда спишется">{prepaymentNote}</Fact>
      ) : null}
    </>
  )
}

/** A held visit: the admin sees the Moscow confirmation deadline, others how long it is kept. */
type HoldFactsProps = Omit<FactsProps, 'facts'> & { showMoscowDeadline: boolean }

export function HoldFacts({ booking, zone, showMoscowDeadline }: HoldFactsProps) {
  if (booking.status !== 'held') return null
  if (showMoscowDeadline) {
    const deadline = booking.confirm_until_msk ?? booking.held_until
    const text = formatVisitMoment(deadline ?? '', moscowTimeZone)
    return (
      <Fact label="Подтвердить до">
        <ZoneValue pending={false} failed={!deadline} text={text} />
      </Fact>
    )
  }
  if (!booking.held_until) return null
  return (
    <Fact label="Держится до">
      <ZoneValue pending={zone.pending} failed={zone.failed} text={zone.moment(booking.held_until)} />
    </Fact>
  )
}

export function CancelFacts({ booking, zone }: Omit<FactsProps, 'facts'>) {
  if (booking.status !== 'cancelled') return null
  return (
    <>
      <Fact label="Кто отменил">{cancelledByLabel(booking.cancelled_by)}</Fact>
      {booking.cancelled_at ? (
        <Fact label="Когда отменили">
          <ZoneValue pending={zone.pending} failed={zone.failed} text={zone.moment(booking.cancelled_at)} />
        </Fact>
      ) : null}
      <Fact label="Причина">{cancellationReasonLabel(booking.cancellation_reason)}</Fact>
    </>
  )
}
