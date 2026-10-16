import type { ReactNode } from 'react'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

export type ConfirmLabels = {
  confirmLabel: string
  busyLabel: string
  cancelLabel: string
}

export const DELETE_LABELS: ConfirmLabels = {
  confirmLabel: 'Удалить',
  busyLabel: 'Удаляем…',
  cancelLabel: 'Не удалять',
}

export type ConfirmDialogProps = ConfirmLabels & {
  title: string
  action: { pending: boolean; error: string | null }
  onConfirm: () => void
  onClose: () => void
  /** The cancel button comes first. */
  cancelFirst?: boolean
  /** The error is shown above the explanation. */
  errorFirst?: boolean
  children: ReactNode
}

/** "Are you sure?" dialog for a destructive action. */
export function ConfirmDialog({ title, action, onClose, errorFirst = false, children, ...rest }: ConfirmDialogProps) {
  const errorLine = action.error ? <ErrorMessage>{action.error}</ErrorMessage> : null
  return (
    <Dialog title={title} pending={action.pending} onClose={onClose}>
      {errorFirst ? errorLine : null}
      {children}
      {errorFirst ? null : errorLine}
      <ConfirmActions pending={action.pending} onClose={onClose} {...rest} />
    </Dialog>
  )
}

type ConfirmActionsProps = ConfirmLabels & {
  pending: boolean
  onConfirm: () => void
  onClose: () => void
  cancelFirst?: boolean
}

function ConfirmActions({ pending, onConfirm, onClose, cancelFirst = false, ...labels }: ConfirmActionsProps) {
  const confirm = (
    <BusyButton key="confirm" variant="danger" pending={pending} busyLabel={labels.busyLabel} onClick={onConfirm}>
      {labels.confirmLabel}
    </BusyButton>
  )
  const cancel = (
    <Button key="cancel" variant="quiet" disabled={pending} onClick={onClose}>
      {labels.cancelLabel}
    </Button>
  )
  return <div className="dialog__actions">{cancelFirst ? [cancel, confirm] : [confirm, cancel]}</div>
}
