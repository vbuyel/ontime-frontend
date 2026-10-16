import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { authApi } from '@/api/auth.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { EntryForm, EntryStatus, LoginLink } from '@/features/entry/EntryForm.tsx'
import {
  applyFieldNotice,
  bannerFrom,
  forgotSchema,
  readFormFailure,
  useCountdown,
  type Banner,
  type ForgotValues,
} from '@/features/entry/form.ts'
import { TextField } from '@/ui/TextField.tsx'

const SENT = 'Если для этой почты есть аккаунт, мы отправили письмо со ссылкой для нового пароля.'

export function ForgotPasswordPage() {
  const [banner, setBanner] = useState<Banner | null>(null)
  const [sent, setSent] = useState(false)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  })

  async function onSubmit(values: ForgotValues) {
    if (paused) return
    setBanner(null)
    try {
      await authApi.forgotPassword({ email: values.email })
      setSent(true)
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

  if (sent) {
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

  const pending = form.formState.isSubmitting

  return (
    <EntryForm
      title="Забыли пароль"
      banner={banner}
      wait={wait}
      pending={pending}
      paused={paused}
      submitLabel="Отправить ссылку"
      pendingLabel="Отправляем…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={<LoginLink />}
    >
      <TextField
        label="Почта"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        disabled={pending}
        error={form.formState.errors.email?.message}
        {...form.register('email')}
      />
    </EntryForm>
  )
}
