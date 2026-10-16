import { reviewsApi } from '@/api/bookings.ts'
import type { Review } from '@/api/types.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

const HIDE_LABELS = { confirmLabel: 'Скрыть отзыв', busyLabel: 'Скрываем…', cancelLabel: 'Не скрывать' }

type HideDialogProps = { reviewId: string; onClose: () => void; onSaved: (review: Review) => void }

export function HideDialog({ reviewId, onClose, onSaved }: HideDialogProps) {
  const action = useAsyncAction(errorText)
  const hide = () => action.run(async () => onSaved(await reviewsApi.hide(reviewId, { auth: true })))
  return (
    <ConfirmDialog
      title="Скрыть отзыв"
      action={action}
      {...HIDE_LABELS}
      onConfirm={() => void hide()}
      onClose={onClose}
      cancelFirst
      errorFirst
    >
      <p className="visits__note">Отзыв пропадёт с публичной страницы мастера. Оценка пересчитается.</p>
    </ConfirmDialog>
  )
}
