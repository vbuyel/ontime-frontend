import type { Customer } from '@/api/types.ts'
import { ContactField } from '@/features/clients/dialog/ContactField.tsx'
import { useClientDialog } from '@/features/clients/dialog/useClientSave.ts'
import { sharedProfileReason, valuesFromCustomer, type ClientFormValues } from '@/features/clients/form.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import './clients.css'

type ClientDialogProps = {
  customer: Customer | null
  initial?: Partial<ClientFormValues>
  onClose: () => void
  onSaved: (customer: Customer) => void
}

const LOCK_NOTE_ID = 'client-contact-lock'

export function ClientDialog({ customer, initial, onClose, onSaved }: ClientDialogProps) {
  const dialog = useClientDialog({ customer, initial, onSaved })
  const pending = dialog.form.formState.isSubmitting
  return (
    <Dialog title={customer ? 'Данные клиента' : 'Новый клиент'} pending={pending} onClose={onClose}>
      <form noValidate onSubmit={dialog.onSubmit}>
        {dialog.banner ? <ErrorMessage>{dialog.banner}</ErrorMessage> : null}
        {dialog.locked ? (
          <p className="clients__lock" id={LOCK_NOTE_ID}>
            {sharedProfileReason}
          </p>
        ) : null}
        <ContactFields dialog={dialog} customer={customer} />
        <DialogActions isNew={customer === null} pending={pending} onClose={onClose} />
      </form>
    </Dialog>
  )
}

function DialogActions({ isNew, pending, onClose }: { isNew: boolean; pending: boolean; onClose: () => void }) {
  return (
    <div className="dialog__actions">
      <BusyButton variant="primary" type="submit" pending={pending} busyLabel={isNew ? 'Добавляем…' : 'Сохраняем…'}>
        {isNew ? 'Добавить' : 'Сохранить'}
      </BusyButton>
      <Button variant="quiet" disabled={pending} onClick={onClose}>
        Отмена
      </Button>
    </div>
  )
}

type ContactFieldsProps = { dialog: ReturnType<typeof useClientDialog>; customer: Customer | null }

type FieldSpec = {
  name: keyof ClientFormValues
  label: string
  autoComplete: string
  type?: string
  /** Phone and email point to the note that explains the lock. */
  explained?: boolean
  hint?: string
}

const CONTACT_FIELDS: readonly FieldSpec[] = [
  { name: 'first_name', label: 'Имя', autoComplete: 'given-name' },
  { name: 'last_name', label: 'Фамилия', autoComplete: 'family-name' },
  { name: 'phone', label: 'Телефон', type: 'tel', autoComplete: 'tel', explained: true },
  {
    name: 'email',
    label: 'Почта',
    type: 'email',
    autoComplete: 'email',
    explained: true,
    hint: 'Можно оставить пустой',
  },
]

/** A locked field keeps the client's stored value. */
function ContactFields({ dialog, customer }: ContactFieldsProps) {
  const { form, locked } = dialog
  const stored = customer ? valuesFromCustomer(customer) : null
  return CONTACT_FIELDS.map(({ explained, hint, ...spec }) => (
    <ContactField
      key={spec.name}
      {...spec}
      form={form}
      locked={locked}
      lockedValue={stored?.[spec.name] ?? ''}
      describedBy={explained && locked ? LOCK_NOTE_ID : undefined}
      hint={locked ? undefined : hint}
    />
  ))
}
