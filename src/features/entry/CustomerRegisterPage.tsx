import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { authApi } from '@/api/auth.ts'
import { destinationAfterCustomerRegister, safeInternalPath } from '@/auth/access.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { EmailField } from '@/features/entry/EmailField.tsx'
import { EntryForm, EntryStatus, LoginLink, entryFormState } from '@/features/entry/EntryForm.tsx'
import { customerSchema, type CustomerValues } from '@/features/entry/form.ts'
import { PasswordFields } from '@/features/entry/PasswordFields.tsx'
import { useFormBanner } from '@/features/entry/useFormBanner.ts'
import { useSignInAfter } from '@/features/entry/useSignInAfter.ts'
import { FormTextField } from '@/ui/FormFields.tsx'

const EMPTY_VALUES: CustomerValues = {
  first_name: '',
  last_name: '',
  phone: '',
  email: '',
  password: '',
  password_confirmation: '',
}

function useCustomerRegister() {
  const [params] = useSearchParams()
  const returnTo = safeInternalPath(params.get('return') ?? '')
  const [created, setCreated] = useState(false)
  const banner = useFormBanner()
  const signIn = useSignInAfter(() => setCreated(true))
  const form = useForm<CustomerValues>({ resolver: zodResolver(customerSchema), defaultValues: EMPTY_VALUES })
  const register = async (values: CustomerValues) => {
    const { password_confirmation: _confirmation, ...account } = values
    const createdUser = await authApi.registerCustomer(account)
    await signIn(createdUser.email, values.password, (role) => destinationAfterCustomerRegister(role, returnTo))
  }
  const onSubmit = (values: CustomerValues) => banner.attempt(form, () => register(values))
  return { banner, form, returnTo, created, onSubmit }
}

function CustomerLinks({ returnTo }: { returnTo: string | null }) {
  return (
    <>
      <LoginLink returnTo={returnTo} />
      <Link className="text-link" to="/register/individual">
        Регистрация ИП
      </Link>
      <Link className="text-link" to="/register/business">
        Регистрация юридического лица
      </Link>
    </>
  )
}

function CustomerFields({ form }: { form: ReturnType<typeof useCustomerRegister>['form'] }) {
  return (
    <>
      <FormTextField form={form} name="first_name" label="Имя" autoComplete="given-name" autoFocus />
      <FormTextField form={form} name="last_name" label="Фамилия" autoComplete="family-name" />
      <FormTextField
        form={form}
        name="phone"
        label="Телефон"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        hint="Международный формат, например +375 29 123 45 67"
      />
      <EmailField form={form} />
      <PasswordFields form={form} />
    </>
  )
}

function AccountCreated({ returnTo }: { returnTo: string | null }) {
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

export function CustomerRegisterPage() {
  const { banner, form, returnTo, created, onSubmit } = useCustomerRegister()
  if (created) return <AccountCreated returnTo={returnTo} />
  return (
    <EntryForm
      title="Регистрация клиента"
      {...entryFormState(banner, form)}
      returnTo={returnTo}
      submitLabel="Создать аккаунт"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={<CustomerLinks returnTo={returnTo} />}
    >
      <CustomerFields form={form} />
    </EntryForm>
  )
}
