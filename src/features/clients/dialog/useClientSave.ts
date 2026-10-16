import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { customersApi } from '@/api/customers.ts'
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

type ClientForm = UseFormReturn<ClientFormValues>

async function saveChanges(customer: Customer, values: ClientFormValues, locked: boolean): Promise<Customer | null> {
  const changes = clientPatch(customer, values, locked)
  if (!changes) return null
  const saved = await customersApi.update(customer.id, changes, { auth: true })
  return saved ?? { ...customer, ...changes, email: changes.email === undefined ? customer.email : changes.email }
}

function publishCustomer(queryClient: QueryClient, customer: Customer) {
  queryClient.setQueryData(['customer', customer.id], customer)
  void queryClient.invalidateQueries({ queryKey: ['customers'] })
  void queryClient.invalidateQueries({ queryKey: ['booking', 'customers'] })
}

/** Puts the stored contacts back into the form. */
function restore(form: ClientForm, source: Customer) {
  const values = valuesFromCustomer(source)
  form.setValue('first_name', values.first_name)
  form.setValue('last_name', values.last_name)
  form.setValue('phone', values.phone)
  form.setValue('email', values.email)
}

type DialogTarget = {
  customer: Customer | null
  initial?: Partial<ClientFormValues>
  onSaved: (customer: Customer) => void
}

/** A shared profile cannot be edited here: the form is reset to it and the reason shown. */
function useLock(form: ClientForm, customer: Customer | null, setBanner: (text: string | null) => void) {
  const [locked, setLocked] = useState(false)
  function refuse(text: string = sharedProfileReason): boolean {
    if (!customer) return false
    setLocked(true)
    restore(form, customer)
    setBanner(text)
    return true
  }
  return { locked, refuse }
}

type Lock = ReturnType<typeof useLock>

type Banner = (text: string | null) => void

function useSaveClient({ customer, onSaved }: DialogTarget, form: ClientForm, lock: Lock, setBanner: Banner) {
  const queryClient = useQueryClient()
  return async function save(values: ClientFormValues) {
    if (customer && lock.locked) return void lock.refuse()
    setBanner(null)
    try {
      const create = () => customersApi.create(clientCreateBody(values), { auth: true })
      const saved = customer ? await saveChanges(customer, values, lock.locked) : await create()
      if (!saved) return setBanner('Измените имя, фамилию, телефон или почту')
      publishCustomer(queryClient, saved)
      onSaved(saved)
    } catch (error) {
      const failure = clientSaveFailure(error)
      if (failure.kind === 'locked' && lock.refuse(failure.text)) return
      if (failure.kind === 'fields' && applyFieldNotice(form, failure.fields)) return
      setBanner(failure.kind === 'fields' ? 'Проверьте поля формы' : failure.text)
    }
  }
}

/** The client form: create a new client or edit one, unless their profile is shared. */
export function useClientDialog(target: DialogTarget) {
  const { customer } = target
  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: customer ? valuesFromCustomer(customer) : blankClient(target.initial),
  })
  const [banner, setBanner] = useState<string | null>(null)
  const lock = useLock(form, customer, setBanner)
  const save = useSaveClient(target, form, lock, setBanner)
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (customer && lock.locked) return void lock.refuse()
    void form.handleSubmit(save)(event)
  }
  return { form, locked: lock.locked, banner, onSubmit }
}
