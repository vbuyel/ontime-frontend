import { useState } from 'react'
import { Link } from 'react-router'
import { authApi } from '@/api/auth.ts'
import { EntryForm, EntryStatus, LoginLink, entryFormState } from '@/features/entry/EntryForm.tsx'
import { type NewPasswordValues } from '@/features/entry/form.ts'
import { PasswordFields } from '@/features/entry/PasswordFields.tsx'
import { useTokenForm } from '@/features/entry/useTokenForm.ts'

const BROKEN = 'Ссылка недействительна или уже использована.'

const RESET_HOW = { token: 'reset', aliases: { new_password: 'password' } } as const

function useResetPassword() {
  const [saved, setSaved] = useState(false)
  const { token, linkText, banner, form, submit } = useTokenForm(BROKEN)
  async function save(values: NewPasswordValues) {
    await authApi.resetPassword({ token, new_password: values.password })
    setSaved(true)
  }
  const onSubmit = (values: NewPasswordValues) => submit(() => save(values), RESET_HOW)
  return { banner, form, linkText, saved, onSubmit }
}

function ResetDone() {
  return (
    <EntryStatus
      title="Новый пароль"
      tone="success"
      label="Пароль сохранён"
      text="Войдите с новым паролем."
      action={<LoginLink variant="button" />}
    />
  )
}

function ResetBroken({ text }: { text: string }) {
  const request = (
    <Link className="text-link" to="/forgot-password">
      Запросить новое письмо
    </Link>
  )
  return (
    <EntryStatus title="Новый пароль" tone="error" label="Ссылка недействительна" text={text} action={request} />
  )
}

export function ResetPasswordPage() {
  const { banner, form, linkText, saved, onSubmit } = useResetPassword()
  if (saved) return <ResetDone />
  if (linkText) return <ResetBroken text={linkText} />
  return (
    <EntryForm
      title="Новый пароль"
      {...entryFormState(banner, form)}
      submitLabel="Сохранить пароль"
      pendingLabel="Сохраняем…"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <PasswordFields form={form} label="Новый пароль" autoFocus />
    </EntryForm>
  )
}
