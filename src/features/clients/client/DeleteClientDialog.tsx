import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { customersApi } from '@/api/customers.ts'
import { deleteClientError } from '@/features/clients/form.ts'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'

const LABELS = { confirmLabel: 'Удалить', busyLabel: 'Удаляем…', cancelLabel: 'Отмена' }

type DeleteClientDialogProps = {
  customerId: string
  onClose: () => void
  /** The server keeps a client with live visits. */
  onRefused: () => void
}

/** After removal: drop the client's cache, refresh the lists and go back to them. */
function useLeave(customerId: string) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  return () => {
    queryClient.removeQueries({ queryKey: ['customer', customerId] })
    void queryClient.invalidateQueries({ queryKey: ['customers'] })
    void queryClient.invalidateQueries({ queryKey: ['booking', 'customers'] })
    navigate('/clients')
  }
}

function useRemoveClient({ customerId, onRefused }: DeleteClientDialogProps) {
  const leave = useLeave(customerId)
  const action = useAsyncAction((failure) => deleteClientError(failure).text)
  const remove = () =>
    action.run(async () => {
      try {
        await customersApi.remove(customerId, { auth: true })
      } catch (failure) {
        if (deleteClientError(failure).active) return onRefused()
        throw failure
      }
      leave()
    })
  return { action, remove }
}

export function DeleteClientDialog(props: DeleteClientDialogProps) {
  const { action, remove } = useRemoveClient(props)
  const { onClose } = props
  return (
    <ConfirmDialog
      title="Удалить клиента"
      action={action}
      {...LABELS}
      onConfirm={() => void remove()}
      onClose={onClose}
    >
      <p className="clients__note">Этот клиент будет снят с организации.</p>
    </ConfirmDialog>
  )
}
