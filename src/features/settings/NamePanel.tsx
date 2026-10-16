import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { customersApi } from '@/api/customers.ts'
import { isApiError } from '@/api/http.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { nameSchema, type NameValues } from '@/features/settings/profileForm.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'

const queryKey = ['customer', 'me'] as const

/** A customer edits the name that businesses see on their bookings. */
export function NamePanel() {
  const queryClient = useQueryClient()
  const profile = useQuery({
    queryKey,
    retry: false,
    queryFn: ({ signal }) => customersApi.getMyProfile({ signal }),
  })
  const [failure, setFailure] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const form = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: { first_name: '', last_name: '' },
  })

  useEffect(() => {
    if (profile.data) {
      form.reset({ first_name: profile.data.first_name, last_name: profile.data.last_name })
    }
  }, [profile.data, form])

  if (profile.isPending) return <Skeleton />
  if (profile.isError || !profile.data) {
    return <ErrorMessage>Не удалось загрузить профиль</ErrorMessage>
  }
  const current = profile.data
  const pending = form.formState.isSubmitting

  async function onSubmit(values: NameValues) {
    setFailure(null)
    setSaved(false)
    const changes: { first_name?: string; last_name?: string } = {}
    if (values.first_name !== current.first_name) changes.first_name = values.first_name
    if (values.last_name !== current.last_name) changes.last_name = values.last_name
    if (Object.keys(changes).length === 0) {
      setFailure('Измените имя или фамилию')
      return
    }
    try {
      const next = await customersApi.updateMyProfile(changes)
      if (next) queryClient.setQueryData(queryKey, next)
      setSaved(true)
    } catch (error) {
      if (isApiError(error) && error.status === 429) setFailure('Слишком много попыток. Повторите позже.')
      else if (isApiError(error) && error.detail) setFailure(error.detail)
      else setFailure('Нет соединения с сервером')
    }
  }

  return (
    <section className="settings__block">
      <h2>Имя</h2>
      <form className="settings__form" noValidate onSubmit={form.handleSubmit(onSubmit)}>
        {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
        {saved ? (
          <p className="settings__pending" role="status">
            Сохранено. Салоны увидят новое имя в ваших записях.
          </p>
        ) : null}
        <TextField
          label="Имя"
          autoComplete="given-name"
          disabled={pending}
          error={form.formState.errors.first_name?.message}
          {...form.register('first_name')}
        />
        <TextField
          label="Фамилия"
          autoComplete="family-name"
          disabled={pending}
          error={form.formState.errors.last_name?.message}
          {...form.register('last_name')}
        />
        <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined}>
          {pending ? 'Сохраняем…' : 'Сохранить имя'}
        </Button>
      </form>
    </section>
  )
}
