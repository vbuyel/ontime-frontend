import { useQueryClient } from '@tanstack/react-query'
import { servicesApi } from '@/api/services.ts'
import type { Service } from '@/api/types.ts'
import { deleteServiceError } from '@/features/manage/serviceForm.ts'
import { publishCatalog } from '@/features/manage/services/publish.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

type DeleteServiceDialogProps = { service: Service; onClose: () => void; onDeleted: () => void }

function useRemoveService({ service, onDeleted }: DeleteServiceDialogProps) {
  const queryClient = useQueryClient()
  const action = useAsyncAction(deleteServiceError)
  const remove = () =>
    action.run(async () => {
      await servicesApi.remove(service.id, { auth: true })
      publishCatalog(queryClient, service.id)
      onDeleted()
    })
  return { action, remove }
}

/** Its body sits in a list wrapper, unlike the shared confirm dialog. */
export function DeleteServiceDialog(props: DeleteServiceDialogProps) {
  const { action, remove } = useRemoveService(props)
  const { pending } = action
  return (
    <Dialog title="Удалить услугу" pending={pending} onClose={props.onClose}>
      <div className="manage__list">
        <p className="manage__note">
          Новая запись на «{props.service.name}» прекратится. Прошедшие визиты с этой услугой останутся.
        </p>
        {action.error ? <ErrorMessage>{action.error}</ErrorMessage> : null}
        <RemoveActions pending={pending} onRemove={() => void remove()} onClose={props.onClose} />
      </div>
    </Dialog>
  )
}

type RemoveActionsProps = { pending: boolean; onRemove: () => void; onClose: () => void }

function RemoveActions({ pending, onRemove, onClose }: RemoveActionsProps) {
  return (
    <div className="dialog__actions">
      <BusyButton variant="danger" pending={pending} busyLabel="Удаляем…" onClick={onRemove}>
        Удалить
      </BusyButton>
      <Button variant="quiet" disabled={pending} onClick={onClose}>
        Отмена
      </Button>
    </div>
  )
}
