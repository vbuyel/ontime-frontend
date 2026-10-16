import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { customersApi } from '@/api/customers.ts'
import { isApiError } from '@/api/http.ts'
import type { Customer } from '@/api/types.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { SaveButton } from '@/features/settings/FormNotice.tsx'
import { nameSchema, type NameValues } from '@/features/settings/profileForm.ts'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

const queryKey = ['customer', 'me'] as const

function nameFailure(error: unknown): string {
  if (isApiError(error) && error.status === 429) return 'Слишком много попыток. Повторите позже.'
  if (isApiError(error) && error.detail) return error.detail
  return 'Нет соединения с сервером'
}

function nameChanges(current: Customer, values: NameValues) {
  const changes: { first_name?: string; last_name?: string } = {}
  if (values.first_name !== current.first_name) changes.first_name = values.first_name
  if (values.last_name !== current.last_name) changes.last_name = values.last_name
  return Object.keys(changes).length === 0 ? null : changes
}

/** Saves the changed names; the form follows the stored profile. */
function useNameValues(current: Customer): UseFormReturn<NameValues> {
  const form = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: { first_name: current.first_name, last_name: current.last_name },
  })
  useEffect(() => {
    form.reset({ first_name: current.first_name, last_name: current.last_name })
  }, [current, form])
  return form
}

type NameChanges = NonNullable<ReturnType<typeof nameChanges>>

function useSaveName(setFailure: (text: string | null) => void, setSaved: (saved: boolean) => void) {
  const queryClient = useQueryClient()
  return async (changes: NameChanges) => {
    try {
      const next = await customersApi.updateMyProfile(changes)
      if (next) queryClient.setQueryData(queryKey, next)
      setSaved(true)
    } catch (error) {
      setFailure(nameFailure(error))
    }
  }
}

function useNameForm(current: Customer) {
  const [failure, setFailure] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const form = useNameValues(current)
  const save = useSaveName(setFailure, setSaved)
  function onSubmit(values: NameValues) {
    setFailure(null)
    setSaved(false)
    const changes = nameChanges(current, values)
    if (!changes) return setFailure('Измените имя или фамилию')
    return save(changes)
  }
  return { form, failure, saved, onSubmit: form.handleSubmit(onSubmit) }
}

/** A customer edits the name that businesses see on their bookings. */
export function NamePanel() {
  const profile = useQuery({
    queryKey,
    retry: false,
    queryFn: ({ signal }) => customersApi.getMyProfile({ signal }),
  })
  if (profile.isPending) return <Skeleton />
  if (profile.isError || !profile.data) return <ErrorMessage>Не удалось загрузить профиль</ErrorMessage>
  return <NameForm current={profile.data} />
}

function NameForm({ current }: { current: Customer }) {
  const { form, failure, saved, onSubmit } = useNameForm(current)
  const pending = form.formState.isSubmitting
  return (
    <section className="settings__block">
      <h2>Имя</h2>
      <form className="settings__form" noValidate onSubmit={onSubmit}>
        {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
        {saved ? (
          <p className="settings__pending" role="status">
            Сохранено. Салоны увидят новое имя в ваших записях.
          </p>
        ) : null}
        <FormTextField form={form} name="first_name" label="Имя" autoComplete="given-name" />
        <FormTextField form={form} name="last_name" label="Фамилия" autoComplete="family-name" />
        <SaveButton pending={pending} disabled={pending} label="Сохранить имя" />
      </form>
    </section>
  )
}
