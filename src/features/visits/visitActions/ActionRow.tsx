import { Link } from 'react-router'
import type { Booking } from '@/api/types.ts'
import { serviceBookingPath } from '@/features/storefront/format.ts'
import type { ActionFlags } from '@/features/visits/visitActions/flags.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'

export type VisitDialog = 'cancel' | 'review' | 'hide'

type ActionRowProps = {
  booking: Booking
  flags: ActionFlags
  confirming: boolean
  onConfirm: () => void
  onDialog: (dialog: VisitDialog) => void
}

/** The visit's buttons: confirm, move, cancel, review, hide the review, book again. */
export function ActionRow({ booking, flags, confirming, onConfirm, onDialog }: ActionRowProps) {
  return (
    <div className="visit-actions__row">
      {flags.confirm ? (
        <BusyButton variant="primary" pending={confirming} busyLabel="Подтверждаем…" onClick={onConfirm}>
          Подтвердить
        </BusyButton>
      ) : null}
      {flags.movable ? <MoveLinks booking={booking} onCancel={() => onDialog('cancel')} /> : null}
      <ReviewButtons flags={flags} onDialog={onDialog} />
      {flags.again ? <BookAgainLink booking={booking} /> : null}
    </div>
  )
}

function ReviewButtons({ flags, onDialog }: Pick<ActionRowProps, 'flags' | 'onDialog'>) {
  return (
    <>
      {flags.review ? (
        <Button variant="normal" onClick={() => onDialog('review')}>
          Оставить отзыв
        </Button>
      ) : null}
      {flags.hide ? (
        <Button variant="danger" onClick={() => onDialog('hide')}>
          Скрыть отзыв
        </Button>
      ) : null}
    </>
  )
}

function MoveLinks({ booking, onCancel }: { booking: Booking; onCancel: () => void }) {
  return (
    <>
      <Link className="button button--normal" to={`/visits/${booking.id}/reschedule`}>
        Перенести
      </Link>
      <Button variant="danger" onClick={onCancel}>
        Отменить
      </Button>
    </>
  )
}

function BookAgainLink({ booking }: { booking: Booking }) {
  return (
    <Link className="button button--primary" to={serviceBookingPath(booking.organization_id, booking.service_id)}>
      Записаться снова
    </Link>
  )
}
