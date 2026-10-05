import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import type { Booking, Customer, Role } from '@/api/types.ts'
import { VisitActions } from '@/features/visits/VisitActions.tsx'
import {
  cancellationReasonLabel,
  cancelledByLabel,
  customerName,
  formatMoney,
  formatVisitInterval,
  formatVisitMoment,
  isBookingStatus,
  moscowTimeZone,
  paymentLabel,
  prepaymentNote,
  visitCurrency,
} from '@/features/visits/format.ts'
import { surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus, Status } from '@/ui/Status.tsx'

/**
 * A button is rendered only when this role can run that action now.
 * Complete and no-show stay off this card until the staff day.
 *
 * Pay: nobody. The card is saved while booking. The only charge is the admin confirmation.
 * Confirm: admin, status held, and the confirmation window has not ended. One charge: the fee, or the service plus the fee. No funds cancels the booking. Staff and customer never.
 * Cancel: customer (own) or admin, status held or confirmed. Staff never.
 * Reschedule: customer (own) or admin, status held or confirmed. Staff never.
 * Complete: staff (own) or admin, status confirmed, and the visit has started. Customer never.
 * No-show: staff (own) or admin, status confirmed, and the visit has started. Customer never.
 * Review: customer, own booking, status completed, ended at most 2 days ago, no review yet.
 *   Admin hides an existing review. Staff never.
 */
export function VisitCard({
  booking,
  showClient,
  showMoscowDeadline = false,
  role,
}: {
  booking: Booking
  showClient: boolean
  showMoscowDeadline?: boolean
  role?: Role
}) {
  const facts = useVisitFacts(booking, showClient)
  const currency = visitCurrency(booking.currency, facts.service.data?.currency)
  const timeZone = facts.organization.data?.timezone
  const zonePending = facts.organization.isPending
  const zoneFailed = facts.organization.isError || (!zonePending && !timeZone)
  const failures = [facts.organization, facts.service, facts.personnel, showClient ? facts.customer : null]
    .map((query) => (query?.isError ? surfacedError(query.error) : null))
    .filter((text): text is string => text !== null)

  return (
    <article className="visit-card">
      {failures.length > 0 ? (
        <div className="visits__list">
          <ErrorMessage>{failures[0]}</ErrorMessage>
          <Button
            variant="normal"
            onClick={() => {
              void facts.organization.refetch()
              void facts.service.refetch()
              void facts.personnel.refetch()
              if (showClient) void facts.customer.refetch()
            }}
          >
            Повторить
          </Button>
        </div>
      ) : null}
      <dl className="visit-facts">
        <Fact label="Статус">
          {isBookingStatus(booking.status) ? (
            <BookingStatus code={booking.status} />
          ) : (
            <Status tone="pending">Неизвестный статус</Status>
          )}
        </Fact>
        <Fact label="Время">
          <ZoneValue
            pending={zonePending}
            failed={zoneFailed}
            text={timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null}
          />
        </Fact>
        <Fact label="Услуга">
          <NamedValue query={facts.service} value={facts.service.data?.name} missing="Услуга недоступна" />
        </Fact>
        <Fact label="Мастер">
          <NamedValue query={facts.personnel} value={facts.personnel.data?.name} missing="Мастер недоступен" />
        </Fact>
        <Fact label="Оплата">{paymentLabel(booking.payment_type)}</Fact>
        <Fact label="Комиссия">{formatMoney(booking.platform_fee_amount, currency)}</Fact>
        <Fact label="Стоимость услуги">{formatMoney(booking.total_amount, currency)}</Fact>
        {booking.status === 'held' || booking.status === 'confirmed' ? (
          <Fact label="Когда спишется">
            {prepaymentNote}
          </Fact>
        ) : null}
        {booking.status === 'held' && showMoscowDeadline ? (
          <Fact label="Подтвердить до">
            <ZoneValue
              pending={false}
              failed={!booking.confirm_until_msk && !booking.held_until}
              text={formatVisitMoment(booking.confirm_until_msk ?? booking.held_until ?? '', moscowTimeZone)}
            />
          </Fact>
        ) : null}
        {booking.status === 'held' && !showMoscowDeadline && booking.held_until ? (
          <Fact label="Держится до">
            <ZoneValue
              pending={zonePending}
              failed={zoneFailed}
              text={timeZone ? formatVisitMoment(booking.held_until, timeZone) : null}
            />
          </Fact>
        ) : null}
        {booking.status === 'cancelled' ? (
          <>
            <Fact label="Кто отменил">{cancelledByLabel(booking.cancelled_by)}</Fact>
            {booking.cancelled_at ? (
              <Fact label="Когда отменили">
                <ZoneValue
                  pending={zonePending}
                  failed={zoneFailed}
                  text={timeZone ? formatVisitMoment(booking.cancelled_at, timeZone) : null}
                />
              </Fact>
            ) : null}
            <Fact label="Причина">{cancellationReasonLabel(booking.cancellation_reason)}</Fact>
          </>
        ) : null}
        {showClient ? <ClientFacts customer={facts.customer} /> : null}
      </dl>
      <VisitActions booking={booking} role={role} />
    </article>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

function ZoneValue({ pending, failed, text }: { pending: boolean; failed: boolean; text: string | null }) {
  if (pending) return <Skeleton width={180} height={20} />
  if (failed || !text) return <span>Время организации неизвестно</span>
  return text
}

function NamedValue<T>({
  query,
  value,
  missing,
}: {
  query: UseQueryResult<T>
  value: string | undefined
  missing: string
}) {
  if (query.isPending) return <Skeleton width={140} height={20} />
  if (query.isSuccess && value) return value
  if (query.isError && surfacedError(query.error)) return 'Не удалось загрузить'
  return missing
}

function ClientFacts({ customer }: { customer: UseQueryResult<Customer> }) {
  if (customer.isPending) {
    return (
      <Fact label="Клиент">
        <Skeleton width={160} height={20} />
      </Fact>
    )
  }

  if (customer.isError && surfacedError(customer.error)) {
    return <Fact label="Клиент">Не удалось загрузить клиента</Fact>
  }

  if (!customer.data) return <Fact label="Клиент">Клиент недоступен</Fact>

  return (
    <>
      <Fact label="Клиент">{customerName(customer.data)}</Fact>
      <Fact label="Телефон">{customer.data.phone}</Fact>
    </>
  )
}
