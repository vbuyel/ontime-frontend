import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { registerBusiness } from '@/api/auth.ts'
import type { LegalForm } from '@/api/types.ts'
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
  todayIso,
  useCountdown,
  type Banner,
  type BusinessValues,
} from '@/features/entry/form.ts'
import { addressFieldAliases, buildAddress, emptyAddressValues } from '@/features/settings/addressForm.ts'
import { SelectField } from '@/ui/SelectField.tsx'
import { TextField } from '@/ui/TextField.tsx'

const TITLES: Record<LegalForm, string> = {
  individual: 'Регистрация ИП',
  legal_entity: 'Регистрация юридического лица',
}

/** Map nested API validation paths for both addresses onto flat form fields. */
const fieldAliases: Record<string, string> = {
  ...addressFieldAliases,
  address: 'city',
  'legal_address.country': 'legal_country',
  'legal_address.city': 'legal_city',
  'legal_address.street': 'legal_street',
  'legal_address.building': 'legal_building',
  'legal_address.formatted': 'legal_street',
  legal_address: 'legal_city',
}

export function BusinessRegisterPage({ legalForm }: { legalForm: LegalForm }) {
  const title = TITLES[legalForm]
  const auth = useAuth()
  const navigate = useNavigate()
  const zone = useMemo(() => browserTimeZone(), [])
  const zones = useMemo(() => timeZoneOptions(zone), [zone])
  const [banner, setBanner] = useState<Banner | null>(null)
  const [created, setCreated] = useState(false)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<BusinessValues>({
    resolver: zodResolver(businessSchema(legalForm)),
    defaultValues: {
      organization_name: '',
      unp: '',
      registration_date: '',
      legal_country: 'BY',
      legal_city: '',
      legal_street: '',
      legal_building: '',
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
      const legalAddress =
        legalForm === 'legal_entity'
          ? buildAddress({
              country: values.legal_country,
              city: values.legal_city,
              street: values.legal_street,
              building: values.legal_building,
            })
          : undefined
      if (!address || (legalForm === 'legal_entity' && !legalAddress)) return
      const createdUser = await registerBusiness({
        organization_name: values.organization_name,
        timezone: values.timezone,
        email: values.email,
        password: values.password,
        legal_form: legalForm,
        unp: values.unp,
        registration_date: values.registration_date,
        ...(legalAddress ? { legal_address: legalAddress } : {}),
        address,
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
        const assigned = applyFieldNotice(form, failure.fields, fieldAliases)
        if (!assigned) setBanner({ kind: 'text', text: 'Запрос не выполнен' })
        return
      }
      setBanner(bannerFrom(failure))
    }
  }

  if (created) {
    return (
      <EntryStatus
        title={title}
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
      title={title}
      banner={banner}
      wait={wait}
      pending={pending}
      paused={paused}
      submitLabel="Создать"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={
        <>
          <LoginLink />
          <Link className="text-link" to="/register">
            Регистрация клиента
          </Link>
          {legalForm === 'individual' ? (
            <Link className="text-link" to="/register/business">
              Регистрация юридического лица
            </Link>
          ) : (
            <Link className="text-link" to="/register/individual">
              Регистрация ИП
            </Link>
          )}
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
      <fieldset className="entry__group" disabled={pending}>
        <legend className="entry__legend">Реквизиты</legend>
        <TextField
          label="УНП"
          inputMode="numeric"
          autoComplete="off"
          maxLength={9}
          hint="9 цифр"
          error={form.formState.errors.unp?.message}
          {...form.register('unp')}
        />
        <TextField
          label="Дата регистрации"
          type="date"
          max={todayIso()}
          error={form.formState.errors.registration_date?.message}
          {...form.register('registration_date')}
        />
      </fieldset>
      {legalForm === 'legal_entity' ? (
        <fieldset className="entry__group" disabled={pending}>
          <legend className="entry__legend">Юридический адрес</legend>
          <TextField
            label="Страна"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            hint="Код страны ISO, например BY"
            error={form.formState.errors.legal_country?.message}
            {...form.register('legal_country')}
          />
          <TextField
            label="Город"
            autoComplete="off"
            error={form.formState.errors.legal_city?.message}
            {...form.register('legal_city')}
          />
          <TextField
            label="Улица / Проспект"
            autoComplete="off"
            error={form.formState.errors.legal_street?.message}
            {...form.register('legal_street')}
          />
          <TextField
            label="Дом"
            autoComplete="off"
            error={form.formState.errors.legal_building?.message}
            {...form.register('legal_building')}
          />
        </fieldset>
      ) : null}
      <fieldset className="entry__group" disabled={pending}>
        <legend className="entry__legend">Фактический адрес</legend>
        <TextField
          label="Страна"
          autoComplete="country"
          autoCapitalize="characters"
          spellCheck={false}
          hint="Код страны ISO, например BY"
          error={form.formState.errors.country?.message}
          {...form.register('country')}
        />
        <TextField
          label="Город"
          autoComplete="address-level2"
          error={form.formState.errors.city?.message}
          {...form.register('city')}
        />
        <TextField
          label="Улица / Проспект"
          autoComplete="street-address"
          error={form.formState.errors.street?.message}
          {...form.register('street')}
        />
        <TextField
          label="Дом"
          autoComplete="off"
          error={form.formState.errors.building?.message}
          {...form.register('building')}
        />
      </fieldset>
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
