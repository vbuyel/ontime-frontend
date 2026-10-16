import type { FormEventHandler, ReactNode } from 'react'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

type DialogFormProps = {
  title: string
  pending: boolean
  notice: string | null
  variant: 'primary' | 'danger'
  labels: { cancel: string; submit: string; busy: string }
  onClose: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  children: ReactNode
}

/** A dialog holding one form: its error line, its fields, "close" and "submit". */
export function DialogForm({ title, pending, notice, variant, labels, onClose, onSubmit, children }: DialogFormProps) {
  return (
    <Dialog title={title} pending={pending} onClose={onClose}>
      <form noValidate onSubmit={onSubmit}>
        {notice ? <ErrorMessage>{notice}</ErrorMessage> : null}
        {children}
        <div className="dialog__actions">
          <Button type="button" variant="quiet" disabled={pending} onClick={onClose}>
            {labels.cancel}
          </Button>
          <BusyButton type="submit" variant={variant} pending={pending} busyLabel={labels.busy}>
            {labels.submit}
          </BusyButton>
        </div>
      </form>
    </Dialog>
  )
}
