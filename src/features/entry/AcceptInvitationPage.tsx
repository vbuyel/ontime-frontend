import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router'
import { acceptInvitation } from '@/api/auth.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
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

const BROKEN = 'Ссылка просрочена или уже использована. Попросите новое приглашение.'

export function AcceptInvitationPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [banner, setBanner] = useState<Banner | null>(null)
  const [linkText, setLinkText] = useState(token ? '' : BROKEN)
  const [created, setCreated] = useState(false)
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
      const staff = await acceptInvitation({ token, password: values.password })
      try {
        await auth.login(staff.email, values.password)
        navigate('/work', { replace: true })
      } catch {
        setCreated(true)
      }
    } catch (error) {
      const failure = readFormFailure(error, 'invitation')
      if (failure.kind === 'link') {
        setLinkText(failure.text)
        return
      }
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
        title="Приглашение мастера"
        tone="success"
        label="Аккаунт создан"
        text="Войти автоматически не удалось. Войдите с почтой из приглашения."
        action={<LoginLink variant="button" />}
      />
    )
  }

  if (linkText) {
    return (
      <EntryStatus title="Приглашение мастера" tone="error" label="Ссылка недействительна" text={linkText} />
    )
  }

  const pending = form.formState.isSubmitting

  return (
    <EntryForm
      title="Приглашение мастера"
      intro="Это аккаунт мастера. Задайте пароль — после этого откроется день мастера."
      banner={banner}
      wait={wait}
      pending={pending}
      paused={paused}
      submitLabel="Создать аккаунт"
      pendingLabel="Создаём…"
      onSubmit={form.handleSubmit(onSubmit)}
      links={<LoginLink />}
    >
      <TextField
        label="Пароль"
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
