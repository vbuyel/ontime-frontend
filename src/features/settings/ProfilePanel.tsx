import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { authApi } from '@/api/auth.ts'
import type { Role } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { forgetLocalSession, omitNextReturn } from '@/auth/session.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { applyFieldNotice, bannerFrom, passwordHint, useCountdown, type Banner } from '@/features/entry/form.ts'
import { NamePanel } from '@/features/settings/NamePanel.tsx'
import { rememberAccountNotice, type AccountNotice } from '@/features/settings/notice.ts'
import {
  deleteRefusal,
  profileClientError,
  profileFailure,
  profileSchema,
  type ProfileValues,
} from '@/features/settings/profileForm.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { TextField } from '@/ui/TextField.tsx'

function deleteWarning(role: Role): string {
  if (role === 'customer') return 'Живые записи будут отменены, профиль исчезнет.'
  if (role === 'staff') return 'Вход отключится.'
  return 'Аккаунт администратора будет закрыт.'
}

function leave(navigate: ReturnType<typeof useNavigate>, notice: AccountNotice) {
  omitNextReturn()
  rememberAccountNotice(notice)
  forgetLocalSession()
  navigate('/login', { replace: true, state: { notice } })
}

export function ProfilePanel() {
  const auth = useAuth()
  const navigate = useNavigate()
  const user = auth.user
  const [banner, setBanner] = useState<Banner | null>(null)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deletePending, setDeletePending] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const wait = useCountdown(banner?.kind === 'rate' ? banner.until : null)
  const paused = wait > 0

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      email: user?.email ?? '',
      current_password: '',
      new_password: '',
    },
  })

  if (!user) return null

  const pending = form.formState.isSubmitting
  const busy = pending || deletePending || auth.logoutPending

  async function onSubmit(values: ProfileValues) {
    if (paused || !user) return
    setBanner(null)
    const clientError = profileClientError(user.email, values)
    if (clientError && 'field' in clientError) {
      form.setError(clientError.field, { message: clientError.message })
      return
    }
    if (clientError) {
      setBanner({ kind: 'text', text: clientError.message })
      return
    }
    const emailChanged = values.email !== user.email
    const passwordChanged = values.new_password.length > 0
    try {
      await authApi.updateMe(
        {
          current_password: values.current_password,
          email: emailChanged ? values.email : undefined,
          new_password: passwordChanged ? values.new_password : undefined,
        },
        { auth: true },
      )
    } catch (error) {
      const failure = profileFailure(error)
      if (failure.kind === 'fields') {
        const assigned = applyFieldNotice(form, failure.fields, { password: 'new_password' })
        if (!assigned) setBanner({ kind: 'text', text: 'Запрос не выполнен' })
        return
      }
      const next = bannerFrom(failure)
      setBanner(next ?? { kind: 'text', text: 'Запрос не выполнен' })
      return
    }

    if (passwordChanged) {
      leave(navigate, emailChanged ? 'password-email' : 'password')
      return
    }

    setPendingEmail(values.email)
    form.reset({ email: user.email, current_password: '', new_password: '' })
  }

  async function onDelete() {
    if (!user || deletePending) return
    setDeletePending(true)
    setDialogError(null)
    try {
      await authApi.deleteAccount({ auth: true })
    } catch (error) {
      const result = deleteRefusal(error)
      if (result.lastAdmin) {
        setRefusal(result.text)
        setConfirmDelete(false)
      } else {
        setDialogError(result.text)
      }
      setDeletePending(false)
      return
    }
    leave(navigate, user.role === 'staff' ? 'disabled' : 'deleted')
  }

  return (
    <div className="settings__panel">
      {user.role === 'customer' ? <NamePanel /> : null}
      <form className="settings__form" noValidate onSubmit={form.handleSubmit(onSubmit)}>
        {banner ? <FormNotice banner={banner} wait={wait} /> : null}
        {pendingEmail ? (
          <p className="settings__pending" role="status">
            Новый адрес ещё не действует. Письмо со ссылкой отправлено на {pendingEmail}. Пока вы её не откроете, в шапке
            остаётся {user.email}.
          </p>
        ) : null}
        <TextField
          label="Почта"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          hint="Новый адрес заработает только после ссылки из письма. До этого в шапке остаётся текущая почта."
          disabled={busy}
          error={form.formState.errors.email?.message}
          {...form.register('email')}
        />
        <TextField
          label="Текущий пароль"
          type="password"
          autoComplete="current-password"
          hint="Нужен, чтобы сохранить почту или пароль."
          disabled={busy}
          error={form.formState.errors.current_password?.message}
          {...form.register('current_password')}
        />
        <TextField
          label="Новый пароль"
          type="password"
          autoComplete="new-password"
          hint={`${passwordHint}. Оставьте пустым, чтобы не менять.`}
          disabled={busy}
          error={form.formState.errors.new_password?.message}
          {...form.register('new_password')}
        />
        <Button type="submit" variant="primary" disabled={busy || paused} aria-busy={pending || undefined}>
          {pending ? 'Сохраняем…' : 'Сохранить'}
        </Button>
      </form>

      <section className="settings__block">
        <h2>Сессия</h2>
        <div className="settings__actions">
          <Button variant="normal" disabled={busy} onClick={() => void auth.logout()}>
            {auth.logoutPending ? 'Выходим…' : 'Выйти'}
          </Button>
          <Button variant="normal" disabled={busy} onClick={() => void auth.logoutAll()}>
            {auth.logoutPending ? 'Выходим…' : 'Выйти везде'}
          </Button>
        </div>
      </section>

      <section className="settings__block">
        <h2>Аккаунт</h2>
        {refusal ? <ErrorMessage>{refusal}</ErrorMessage> : null}
        <Button variant="danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
          Удалить аккаунт
        </Button>
      </section>

      {confirmDelete ? (
        <Dialog title="Удалить аккаунт" pending={deletePending} onClose={() => setConfirmDelete(false)}>
          <p className="settings__note">{deleteWarning(user.role)}</p>
          {dialogError ? <ErrorMessage>{dialogError}</ErrorMessage> : null}
          <div className="dialog__actions">
            <Button type="button" variant="quiet" disabled={deletePending} onClick={() => setConfirmDelete(false)}>
              Не удалять
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={deletePending}
              aria-busy={deletePending || undefined}
              onClick={() => void onDelete()}
            >
              {deletePending ? 'Удаляем…' : 'Удалить аккаунт'}
            </Button>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}

function FormNotice({ banner, wait }: { banner: Banner; wait: number }) {
  if (banner.kind === 'rate') {
    return <ErrorMessage>{wait > 0 ? `Слишком много попыток. Повторите через ${wait} с.` : 'Слишком много попыток.'}</ErrorMessage>
  }
  if (banner.kind === 'phone') return <ErrorMessage>Этот телефон уже зарегистрирован.</ErrorMessage>
  if (banner.kind === 'email') return <ErrorMessage>Эта почта уже зарегистрирована.</ErrorMessage>
  return <ErrorMessage>{banner.text}</ErrorMessage>
}
