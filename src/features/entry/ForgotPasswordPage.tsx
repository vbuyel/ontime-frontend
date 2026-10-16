import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { authApi } from '@/api/auth.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { EmailField } from '@/features/entry/EmailField.tsx'
import { EntryForm, EntryStatus, LoginLink, entryFormState } from '@/features/entry/EntryForm.tsx'
import { forgotSchema, type ForgotValues } from '@/features/entry/form.ts'
import { useFormBanner } from '@/features/entry/useFormBanner.ts'

const SENT = 'Если для этой почты есть аккаунт, мы отправили письмо со ссылкой для нового пароля.'

function useForgotPassword() {
  const [sent, setSent] = useState(false)
  const banner = useFormBanner()
  const form = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } })
  const send = async (values: ForgotValues) => {
    await authApi.forgotPassword({ email: values.email })
    setSent(true)
  }
  const onSubmit = (values: ForgotValues) => banner.attempt(form, () => send(values))
  return { banner, form, sent, onSubmit }
}

function LinkSent() {
  return (
    <EntryStatus
      title="Забыли пароль"
      tone="success"
      label="Письмо отправлено"
      text={SENT}
      action={<LoginLink variant="button" />}
    />
  )
}

export function ForgotPasswordPage() {
  const { banner, form, sent, onSubmit } = useForgotPassword()
  if (sent) return <LinkSent />
  return (
    <EntryForm
      title="Забыли пароль"
      {...entryFormState(banner, form)}
      submitLabel="Отправить ссылку"
      pendingLabel="Отправляем…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={<LoginLink />}
    >
      <EmailField form={form} autoFocus />
    </EntryForm>
  )
}
