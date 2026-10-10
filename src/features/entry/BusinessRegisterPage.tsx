import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { registerBusiness } from '@/api/auth.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { zodResolver } from '@/auth/zodResolver.ts'
import { EntryForm, EntryStatus, LoginLink } from '@/features/entry/EntryForm.tsx'
import {
  applyFieldNotice,
  bannerFrom,
  browserTimeZone,
  businessSchema,
  passwordHint,
  readFormFailure,
  timeZoneOptions,
  useCountdown,
  type Banner,
  type BusinessValues,
} from '@/features/entry/form.ts'
import { addressFieldAliases, buildAddress, emptyAddressValues } from '@/features/settings/addressForm.ts'
import { SelectField } from '@/ui/SelectField.tsx'
import { TextField } from '@/ui/TextField.tsx'

export function BusinessRegisterPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const zone = useMemo(() => browserTimeZone(), [])
  const zones = useMemo(() => timeZoneOptions(zone), [zone])
  const [banner, setBanner] = useState<Banner | null>(null)
  const [created, setCreated] = useState(false)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<BusinessValues>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      organization_name: '',
      timezone: zone,
      email: '',
      password: '',
      password_confirmation: '',
      ...emptyAddressValues(),
    },
  })

  async function onSubmit(values: BusinessValues) {
    if (paused) return
    setBanner(null)
    try {
      const address = buildAddress(values)
      const createdUser = await registerBusiness({
        organization_name: values.organization_name,
        timezone: values.timezone,
        email: values.email,
        password: values.password,
        ...(address ? { address } : {}),
      })
      try {
        await auth.login(createdUser.email, values.password)
        navigate('/manage', { replace: true })
      } catch {
        setCreated(true)
      }
    } catch (error) {
      const failure = readFormFailure(error)
      if (failure.kind === 'fields') {
        const assigned = applyFieldNotice(form, failure.fields, addressFieldAliases)
        if (!assigned) setBanner({ kind: 'text', text: 'Запрос не выполнен' })
        return
      }
      setBanner(bannerFrom(failure))
    }
  }

  if (created) {
    return (
      <EntryStatus
        title="Регистрация организации"
        tone="success"
        label="Организация создана"
        text="Войти автоматически не удалось. Войдите с указанной почтой."
        action={<LoginLink variant="button" />}
      />
    )
  }

  const pending = form.formState.isSubmitting

  return (
    <EntryForm
      title="Регистрация организации"
      banner={banner}
      wait={wait}
      pending={pending}
      paused={paused}
      submitLabel="Создать организацию"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={
        <>
          <LoginLink />
          <Link className="text-link" to="/register">
            Регистрация клиента
          </Link>
        </>
      }
    >
      <TextField
        label="Название"
        autoComplete="organization"
        autoFocus
        disabled={pending}
        error={form.formState.errors.organization_name?.message}
        {...form.register('organization_name')}
      />
      <SelectField
        label="Часовой пояс"
        options={zones}
        hint="Время организации показывается в этом поясе"
        disabled={pending}
        error={form.formState.errors.timezone?.message}
        {...form.register('timezone')}
      />
      <TextField
        label="Страна"
        autoComplete="country"
        autoCapitalize="characters"
        spellCheck={false}
        hint="Адрес необязателен. Код страны ISO, например BY"
        disabled={pending}
        error={form.formState.errors.country?.message}
        {...form.register('country')}
      />
      <TextField
        label="Город"
        autoComplete="address-level2"
        disabled={pending}
        error={form.formState.errors.city?.message}
        {...form.register('city')}
      />
      <TextField
        label="Улица / Проспект"
        autoComplete="street-address"
        disabled={pending}
        error={form.formState.errors.street?.message}
        {...form.register('street')}
      />
      <TextField
        label="Дом"
        autoComplete="off"
        disabled={pending}
        error={form.formState.errors.building?.message}
        {...form.register('building')}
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
