import { useState } from 'react'
import { authApi } from '@/api/auth.ts'
import { EntryForm, EntryStatus, LoginLink, entryFormState } from '@/features/entry/EntryForm.tsx'
import { type NewPasswordValues } from '@/features/entry/form.ts'
import { PasswordFields } from '@/features/entry/PasswordFields.tsx'
import { useSignInAfter } from '@/features/entry/useSignInAfter.ts'
import { useTokenForm } from '@/features/entry/useTokenForm.ts'

const BROKEN = 'Ссылка просрочена или уже использована. Попросите новое приглашение.'

const TITLE = 'Приглашение мастера'

function useAcceptInvitation() {
  const [created, setCreated] = useState(false)
  const { token, linkText, banner, form, submit } = useTokenForm(BROKEN)
  const signIn = useSignInAfter(() => setCreated(true))
  async function accept(values: NewPasswordValues) {
    const staff = await authApi.acceptInvitation({ token, password: values.password })
    await signIn(staff.email, values.password, () => '/work')
  }
  const onSubmit = (values: NewPasswordValues) => submit(() => accept(values), { token: 'invitation' })
  return { banner, form, linkText, created, onSubmit }
}

function AccountCreated() {
  return (
    <EntryStatus
      title={TITLE}
      tone="success"
      label="Аккаунт создан"
      text="Войти автоматически не удалось. Войдите с почтой из приглашения."
      action={<LoginLink variant="button" />}
    />
  )
}

export function AcceptInvitationPage() {
  const { banner, form, linkText, created, onSubmit } = useAcceptInvitation()
  if (created) return <AccountCreated />
  if (linkText) return <EntryStatus title={TITLE} tone="error" label="Ссылка недействительна" text={linkText} />
  return (
    <EntryForm
      title={TITLE}
      intro="Это аккаунт мастера. Задайте пароль — после этого откроется день мастера."
      {...entryFormState(banner, form)}
      submitLabel="Создать аккаунт"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={<LoginLink />}
    >
      <PasswordFields form={form} autoFocus />
    </EntryForm>
  )
}
