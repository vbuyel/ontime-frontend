import { personnelApi } from '@/api/personnel.ts'
import type { PortfolioItem } from '@/api/types.ts'
import { failureText, portfolioFailure } from '@/features/work/portfolioForm.ts'
import { ConfirmDialog, DELETE_LABELS } from '@/ui/ConfirmDialog.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

type DeleteWorkDialogProps = {
  personnelId: string
  item: PortfolioItem
  onClose: () => void
  onDeleted: () => Promise<void>
}

export function DeleteWorkDialog({ personnelId, item, onClose, onDeleted }: DeleteWorkDialogProps) {
  const action = useAsyncAction((failure) => failureText(portfolioFailure(failure)))
  const remove = () =>
    action.run(async () => {
      await personnelApi.deletePortfolioItem(personnelId, item.id, { auth: true })
      await onDeleted()
    })
  return (
    <ConfirmDialog
      title="Удалить работу"
      action={action}
      {...DELETE_LABELS}
      onConfirm={() => void remove()}
      onClose={onClose}
    >
      <p className="portfolio-page__note">Фото пропадёт из портфолио и с витрины.</p>
    </ConfirmDialog>
  )
}
