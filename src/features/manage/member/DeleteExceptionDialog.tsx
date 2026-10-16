import { personnelApi } from '@/api/personnel.ts'
import type { ScheduleException } from '@/api/types.ts'
import { formatDayLabel } from '@/features/booking/time.ts'
import { exceptionLabel } from '@/features/manage/member/exceptionLabel.ts'
import { teamListError } from '@/features/manage/teamForm.ts'
import { ConfirmDialog, DELETE_LABELS } from '@/ui/ConfirmDialog.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

type DeleteExceptionDialogProps = {
  personnelId: string
  exception: ScheduleException
  onClose: () => void
  onDeleted: () => Promise<void>
}

function useDeleteException({ personnelId, exception, onDeleted }: DeleteExceptionDialogProps) {
  const action = useAsyncAction((failure) => teamListError(failure, 'Исключение не удалено'))
  const remove = () =>
    action.run(async () => {
      await personnelApi.deleteScheduleException(personnelId, exception.id, { auth: true })
      await onDeleted()
    })
  return { action, remove }
}

export function DeleteExceptionDialog(props: DeleteExceptionDialogProps) {
  const { action, remove } = useDeleteException(props)
  const { exception } = props
  const when = formatDayLabel(exception.day) ?? exception.day
  return (
    <ConfirmDialog
      title="Удалить исключение"
      action={action}
      {...DELETE_LABELS}
      onConfirm={() => void remove()}
      onClose={props.onClose}
    >
      <p className="manage__note">
        {when}, {exceptionLabel(exception).toLowerCase()}. День снова пойдёт по неделе.
      </p>
    </ConfirmDialog>
  )
}
