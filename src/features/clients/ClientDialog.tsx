import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { createCustomer, updateCustomer } from '@/api/customers.ts'
import type { Customer } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice } from '@/features/entry/form.ts'
import {
  blankClient,
  clientCreateBody,
  clientPatch,
  clientSaveFailure,
  clientSchema,
  sharedProfileReason,
  valuesFromCustomer,
  type ClientFormValues,
} from '@/features/clients/form.ts'
import { Button } from '@/ui/Button.tsx'
import './clients.css'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { TextField } from '@/ui/TextField.tsx'

export function ClientDialog({
  customer,
  initial,
  onClose,
  onSaved,
}: {
  customer: Customer | null
  initial?: Partial<ClientFormValues>
  onClose: () => void
  onSaved: (customer: Customer) => void
}) {
  const queryClient = useQueryClient()
  const [locked, setLocked] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: customer ? valuesFromCustomer(customer) : blankClient(initial),
  })
  const pending = form.formState.isSubmitting

  function restore(source: Customer) {
    const values = valuesFromCustomer(source)
    form.setValue('first_name', values.first_name)
    form.setValue('last_name', values.last_name)
    form.setValue('phone', values.phone)
    form.setValue('email', values.email)
  }

  function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (customer && locked) {
      restore(customer)
      setBanner(sharedProfileReason)
      return
    }
    void form.handleSubmit(save)(event)
  }

  async function save(values: ClientFormValues) {
    if (customer && locked) {
      restore(customer)
      setBanner(sharedProfileReason)
      return
    }
    setBanner(null)
    try {
      const saved = customer ? await saveChanges(customer, values, locked) : await createCustomer(clientCreateBody(values), { auth: true })
      if (!saved) {
        setBanner('Измените имя, фамилию, телефон или почту')
        return
      }
      publishCustomer(queryClient, saved)
      onSaved(saved)
    } catch (error) {
      const failure = clientSaveFailure(error)
      if (failure.kind === 'locked' && customer) {
        setLocked(true)
        restore(customer)
        setBanner(failure.text)
        return
      }
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }

  const phone = form.register('phone')
  const email = form.register('email')
  const firstName = form.register('first_name')
  const lastName = form.register('last_name')

  return (
    <Dialog title={customer ? 'Данные клиента' : 'Новый клиент'} pending={pending} onClose={onClose}>
      <form noValidate onSubmit={onFormSubmit}>
        {banner ? <ErrorMessage>{banner}</ErrorMessage> : null}
        {locked ? (
          <p className="clients__lock" id="client-contact-lock">
            {sharedProfileReason}
          </p>
        ) : null}
        <TextField
          label="Имя"
          autoComplete="given-name"
          readOnly={locked}
          data-locked={locked ? 'true' : undefined}
          aria-disabled={locked || undefined}
          error={form.formState.errors.first_name?.message}
          {...firstName}
          onChange={(event) => {
            if (locked && customer) {
              event.target.value = customer.first_name
              return
            }
            void firstName.onChange(event)
          }}
        />
        <TextField
          label="Фамилия"
          autoComplete="family-name"
          readOnly={locked}
          data-locked={locked ? 'true' : undefined}
          aria-disabled={locked || undefined}
          error={form.formState.errors.last_name?.message}
          {...lastName}
          onChange={(event) => {
            if (locked && customer) {
              event.target.value = customer.last_name
              return
            }
            void lastName.onChange(event)
          }}
        />
        <TextField
          label="Телефон"
          type="tel"
          autoComplete="tel"
          readOnly={locked}
          data-locked={locked ? 'true' : undefined}
          aria-disabled={locked || undefined}
          aria-describedby={locked ? 'client-contact-lock' : undefined}
          error={form.formState.errors.phone?.message}
          {...phone}
          onChange={(event) => {
            if (locked && customer) {
              event.target.value = customer.phone
              return
            }
            void phone.onChange(event)
          }}
        />
        <TextField
          label="Почта"
          type="email"
          autoComplete="email"
          readOnly={locked}
          data-locked={locked ? 'true' : undefined}
          aria-disabled={locked || undefined}
          aria-describedby={locked ? 'client-contact-lock' : undefined}
          hint={locked ? undefined : 'Можно оставить пустой'}
          error={form.formState.errors.email?.message}
          {...email}
          onChange={(event) => {
            if (locked && customer) {
              event.target.value = customer.email ?? ''
              return
            }
            void email.onChange(event)
          }}
        />
        <div className="dialog__actions">
          <Button variant="primary" type="submit" disabled={pending} aria-busy={pending || undefined}>
            {pending ? (customer ? 'Сохраняем…' : 'Добавляем…') : customer ? 'Сохранить' : 'Добавить'}
          </Button>
          <Button variant="quiet" disabled={pending} onClick={onClose}>
            Отмена
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

async function saveChanges(
  customer: Customer,
  values: ClientFormValues,
  locked: boolean,
): Promise<Customer | null> {
  const changes = clientPatch(customer, values, locked)
  if (!changes) return null
  const saved = await updateCustomer(customer.id, changes, { auth: true })
  return saved ?? { ...customer, ...changes, email: changes.email === undefined ? customer.email : changes.email }
}

function publishCustomer(queryClient: ReturnType<typeof useQueryClient>, customer: Customer) {
  queryClient.setQueryData(['customer', customer.id], customer)
  void queryClient.invalidateQueries({ queryKey: ['customers'] })
  void queryClient.invalidateQueries({ queryKey: ['booking', 'customers'] })
}
