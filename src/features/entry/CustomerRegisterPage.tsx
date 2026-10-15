import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { registerCustomer } from '@/api/auth.ts'
import { destinationAfterCustomerRegister, safeInternalPath } from '@/auth/access.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { zodResolver } from '@/auth/zodResolver.ts'
import { EntryForm, EntryStatus, LoginLink } from '@/features/entry/EntryForm.tsx'
import {
  applyFieldNotice,
  bannerFrom,
  customerSchema,
  passwordHint,
  readFormFailure,
  useCountdown,
  type Banner,
  type CustomerValues,
} from '@/features/entry/form.ts'
import { TextField } from '@/ui/TextField.tsx'

export function CustomerRegisterPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const returnTo = safeInternalPath(params.get('return') ?? '')
  const [banner, setBanner] = useState<Banner | null>(null)
  const [created, setCreated] = useState(false)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: { first_name: '', last_name: '', phone: '', email: '', password: '', password_confirmation: '' },
  })

  async function onSubmit(values: CustomerValues) {
    if (paused) return
    setBanner(null)
    try {
      const createdUser = await registerCustomer({
        first_name: values.first_name,
        last_name: values.last_name,
        phone: values.phone,
        email: values.email,
        password: values.password,
      })
      try {
        const signedIn = await auth.login(createdUser.email, values.password)
        navigate(destinationAfterCustomerRegister(signedIn.role, returnTo), { replace: true })
      } catch {
        setCreated(true)
      }
    } catch (error) {
      const failure = readFormFailure(error)
      if (failure.kind === 'fields') {
        const assigned = applyFieldNotice(form, failure.fields)
        if (!assigned) setBanner({ kind: 'text', text: 'Запрос не выполнен' })
        return
      }
      setBanner(bannerFrom(failure))
    }
  }

  if (created) {
    return (
      <EntryStatus
        title="Регистрация клиента"
        tone="success"
        label="Аккаунт создан"
        text="Войти автоматически не удалось. Войдите с указанной почтой."
        action={<LoginLink returnTo={returnTo} variant="button" />}
      />
    )
  }

  const pending = form.formState.isSubmitting

  return (
    <EntryForm
      title="Регистрация клиента"
      banner={banner}
      wait={wait}
      returnTo={returnTo}
      pending={pending}
      paused={paused}
      submitLabel="Создать аккаунт"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={
        <>
          <LoginLink returnTo={returnTo} />
          <Link className="text-link" to="/register/individual">
            Регистрация ИП
          </Link>
          <Link className="text-link" to="/register/business">
            Регистрация юридического лица
          </Link>
        </>
      }
    >
      <TextField
        label="Имя"
        autoComplete="given-name"
        autoFocus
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
      <TextField
        label="Телефон"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        hint="Международный формат, например +375 29 123 45 67"
        disabled={pending}
        error={form.formState.errors.phone?.message}
        {...form.register('phone')}
      />
      <TextField
        label="Почта"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        disabled={pending}
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
      <TextField
        label="Пароль"
        type="password"
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        hint={passwordHint}
        disabled={pending}
        error={form.formState.errors.password?.message}
        {...form.register('password')}
      />
      <TextField
        label="Подтверждение пароля"
        type="password"
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        disabled={pending}
        error={form.formState.errors.password_confirmation?.message}
        {...form.register('password_confirmation')}
      />
    </EntryForm>
  )
}
