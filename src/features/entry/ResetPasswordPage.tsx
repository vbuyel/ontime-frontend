import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router'
import { authApi } from '@/api/auth.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { EntryForm, EntryStatus, LoginLink } from '@/features/entry/EntryForm.tsx'
import {
  applyFieldNotice,
  bannerFrom,
  newPasswordSchema,
  passwordHint,
  readFormFailure,
  useCountdown,
  type Banner,
  type NewPasswordValues,
} from '@/features/entry/form.ts'
import { TextField } from '@/ui/TextField.tsx'

const BROKEN = 'Ссылка недействительна или уже использована.'

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [banner, setBanner] = useState<Banner | null>(null)
  const [linkText, setLinkText] = useState(token ? '' : BROKEN)
  const [saved, setSaved] = useState(false)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', password_confirmation: '' },
  })

  async function onSubmit(values: NewPasswordValues) {
    if (paused || token === '') return
    setBanner(null)
    try {
      await authApi.resetPassword({ token, new_password: values.password })
      setSaved(true)
    } catch (error) {
      const failure = readFormFailure(error, 'reset')
      if (failure.kind === 'link') {
        setLinkText(failure.text)
        return
      }
      if (failure.kind === 'fields') {
        const assigned = applyFieldNotice(form, failure.fields, { new_password: 'password' })
        if (!assigned) setBanner({ kind: 'text', text: 'Запрос не выполнен' })
        return
      }
      setBanner(bannerFrom(failure))
    }
  }

  if (saved) {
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

  if (linkText) {
    return (
      <EntryStatus
        title="Новый пароль"
        tone="error"
        label="Ссылка недействительна"
        text={linkText}
        action={
          <Link className="text-link" to="/forgot-password">
            Запросить новое письмо
          </Link>
        }
      />
    )
  }

  const pending = form.formState.isSubmitting

  return (
    <EntryForm
      title="Новый пароль"
      banner={banner}
      wait={wait}
      pending={pending}
      paused={paused}
      submitLabel="Сохранить пароль"
      pendingLabel="Сохраняем…"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <TextField
        label="Новый пароль"
        type="password"
        autoComplete="new-password"
        autoCapitalize="none"
        spellCheck={false}
        hint={passwordHint}
        autoFocus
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
