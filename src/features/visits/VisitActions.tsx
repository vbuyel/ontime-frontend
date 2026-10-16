import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Booking, Review, Role } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { confirmResultText } from '@/features/visits/actions.ts'
import { rememberReviewExists, readRememberedReview, type RememberedReview } from '@/features/visits/reviewMemory.ts'
import { ActionRow, type VisitDialog } from '@/features/visits/visitActions/ActionRow.tsx'
import { CancelDialog } from '@/features/visits/visitActions/CancelDialog.tsx'
import { confirmErrorText } from '@/features/visits/visitActions/errors.ts'
import { VisitFinishButtons } from '@/features/visits/visitActions/FinishButtons.tsx'
import { actionFlags, hasAnyAction, hasRowActions, type ActionFlags } from '@/features/visits/visitActions/flags.ts'
import { HideDialog } from '@/features/visits/visitActions/HideDialog.tsx'
import { publishBooking, publishReview, transitionBooking } from '@/features/visits/visitActions/publish.ts'
import { ReviewDialog } from '@/features/visits/visitActions/ReviewDialog.tsx'
import { useRememberedReview, useVisitClock } from '@/features/visits/visitActions/useVisitClock.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

export { VisitFinishButtons }

/** Confirming a held visit; the outcome (or the refusal) becomes the notice. */
function useConfirm(booking: Booking, setNotice: (notice: string | null) => void) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  async function confirm() {
    if (confirming) return
    setConfirming(true)
    setNotice(null)
    try {
      setNotice(confirmResultText(await transitionBooking(queryClient, booking, 'confirmed')))
    } catch (error) {
      setNotice(confirmErrorText(error))
    } finally {
      setConfirming(false)
    }
  }
  return { confirming, confirm }
}

/** The panel's own state: the open dialog, the last notice, confirming, and the clock. */
function usePanel(booking: Booking) {
  const remembered = useRememberedReview(booking.id)
  const now = useVisitClock(booking)
  const [dialog, setDialog] = useState<VisitDialog | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { confirming, confirm } = useConfirm(booking, setNotice)
  return { remembered, now, dialog, setDialog, notice, setNotice, confirming, confirm }
}

type Panel = ReturnType<typeof usePanel>

/**
 * Pay is never a separate button: the card is saved while booking.
 * Complete and no-show: the master on their own confirmed visit, or an admin on any confirmed visit,
 * after it has started.
 */
export function VisitActions({ booking, role }: { booking: Booking; role: Role | undefined }) {
  const user = useAuth().user
  const panel = usePanel(booking)
  if (!role) return null
  const flags = actionFlags({ role, user, booking, remembered: panel.remembered, now: panel.now })
  if (!hasAnyAction(flags) && !panel.notice) return null
  return <ActionPanel booking={booking} flags={flags} panel={panel} />
}

function ActionPanel({ booking, flags, panel }: { booking: Booking; flags: ActionFlags; panel: Panel }) {
  return (
    <div className="visit-actions">
      <ActionNotes flags={flags} notice={panel.notice} />
      {flags.finish ? <VisitFinishButtons booking={booking} /> : null}
      {hasRowActions(flags) ? <PanelRow booking={booking} flags={flags} panel={panel} /> : null}
      <ActionDialogs
        booking={booking}
        dialog={panel.dialog}
        remembered={panel.remembered}
        onDialog={panel.setDialog}
        onNotice={panel.setNotice}
      />
    </div>
  )
}

function PanelRow({ booking, flags, panel }: { booking: Booking; flags: ActionFlags; panel: Panel }) {
  return (
    <ActionRow
      booking={booking}
      flags={flags}
      confirming={panel.confirming}
      onConfirm={() => void panel.confirm()}
      onDialog={panel.setDialog}
    />
  )
}

function ActionNotes({ flags, notice }: { flags: ActionFlags; notice: string | null }) {
  return (
    <>
      {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
      {flags.reviewedNote ? <p className="visits__note">Отзыв уже оставлен.</p> : null}
      {flags.finishLater ? <p className="visits__note">Завершить можно после начала визита.</p> : null}
    </>
  )
}

type ActionDialogsProps = {
  booking: Booking
  dialog: VisitDialog | null
  remembered: RememberedReview | null
  onDialog: (dialog: VisitDialog | null) => void
  onNotice: (notice: string | null) => void
}

/** What each dialog's success does to the caches and to this panel. */
function useDialogOutcomes({ booking, onDialog, onNotice }: ActionDialogsProps) {
  const queryClient = useQueryClient()
  const close = () => onDialog(null)
  function cancelled(updated: Booking) {
    publishBooking(queryClient, updated)
    close()
    onNotice(null)
  }
  function reviewed(review: Review) {
    publishReview(queryClient, review)
    close()
  }
  function alreadyReviewed() {
    rememberReviewExists(booking.id)
    queryClient.setQueryData(['booking-review', booking.id], readRememberedReview(booking.id))
    close()
  }
  return { close, cancelled, reviewed, alreadyReviewed }
}

function ActionDialogs(props: ActionDialogsProps) {
  const { booking, dialog, remembered } = props
  const { close, cancelled, reviewed, alreadyReviewed } = useDialogOutcomes(props)
  if (dialog === 'cancel') return <CancelDialog bookingId={booking.id} onClose={close} onSaved={cancelled} />
  if (dialog === 'hide' && remembered?.id) {
    return <HideDialog reviewId={remembered.id} onClose={close} onSaved={reviewed} />
  }
  if (dialog !== 'review') return null
  return <ReviewDialog bookingId={booking.id} onClose={close} onSaved={reviewed} onAlreadyReviewed={alreadyReviewed} />
}
