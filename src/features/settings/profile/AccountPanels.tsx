import type { Role, User } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { passwordHint } from '@/features/entry/form.ts'
import { FormNotice, SaveButton } from '@/features/settings/FormNotice.tsx'
import { useAccountForm } from '@/features/settings/profile/useAccountForm.ts'
import { useLeaveToLogin } from '@/features/settings/notice.ts'
import { deleteRefusal } from '@/features/settings/profileForm.ts'
import { authApi } from '@/api/auth.ts'
import { Button } from '@/ui/Button.tsx'
import { ConfirmDialog } from '@/ui/ConfirmDialog.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { FormTextField } from '@/ui/FormFields.tsx'
import { useAsyncAction } from '@/ui/useAsyncAction.ts'
import { useState } from 'react'
import { can } from '@/auth/roles.ts'

export function AccountForm({ user, busy }: { user: User; busy: boolean }) {
  const account = useAccountForm(user)
  const { form, notice } = account
  const pending = form.formState.isSubmitting
  const locked = busy || pending
  return (
    <form className="settings__form" noValidate onSubmit={account.onSubmit}>
      <FormNotice banner={notice.banner} wait={notice.wait} />
      {account.pendingEmail ? <PendingEmail pending={account.pendingEmail} current={user.email} /> : null}
      <EmailField form={form} disabled={locked} />
      <PasswordFields form={form} disabled={locked} />
      <SaveButton pending={pending} disabled={locked || notice.paused} />
    </form>
  )
}

function PendingEmail({ pending, current }: { pending: string; current: string }) {
  return (
    <p className="settings__pending" role="status">
      Новый адрес ещё не действует. Письмо со ссылкой отправлено на {pending}. Пока вы её не откроете,
      в шапке остаётся {current}.
    </p>
  )
}

function EmailField({ form, disabled }: { form: FormProp; disabled: boolean }) {
  return (
    <FormTextField
      form={form}
      name="email"
      label="Почта"
      type="email"
      autoComplete="email"
      autoCapitalize="none"
      spellCheck={false}
      hint="Новый адрес заработает только после ссылки из письма. До этого в шапке остаётся текущая почта."
      disabled={disabled}
    />
  )
}

type FormProp = ReturnType<typeof useAccountForm>['form']

function PasswordFields({ form, disabled }: { form: FormProp; disabled: boolean }) {
  return (
    <>
      <FormTextField
        form={form}
        name="current_password"
        label="Текущий пароль"
        type="password"
        autoComplete="current-password"
        hint="Нужен, чтобы сохранить почту или пароль."
        disabled={disabled}
      />
      <NewPasswordField form={form} disabled={disabled} />
    </>
  )
}

function NewPasswordField({ form, disabled }: { form: FormProp; disabled: boolean }) {
  return (
    <FormTextField
      form={form}
      name="new_password"
      label="Новый пароль"
      type="password"
      autoComplete="new-password"
      hint={`${passwordHint}. Оставьте пустым, чтобы не менять.`}
      disabled={disabled}
    />
  )
}

export function SessionSection({ busy }: { busy: boolean }) {
  const auth = useAuth()
  const label = (text: string) => (auth.logoutPending ? 'Выходим…' : text)
  return (
    <section className="settings__block">
      <h2>Сессия</h2>
      <div className="settings__actions">
        <Button variant="normal" disabled={busy} onClick={() => void auth.logout()}>
          {label('Выйти')}
        </Button>
        <Button variant="normal" disabled={busy} onClick={() => void auth.logoutAll()}>
          {label('Выйти везде')}
        </Button>
      </div>
    </section>
  )
}

function deleteWarning(role: Role): string {
  if (can(role, 'shopAsClient')) return 'Живые записи будут отменены, профиль исчезнет.'
  if (can(role, 'actForOwnMasterOnly')) return 'Вход отключится.'
  return 'Аккаунт администратора будет закрыт.'
}

const DELETE_LABELS = { confirmLabel: 'Удалить аккаунт', busyLabel: 'Удаляем…', cancelLabel: 'Не удалять' }

/** The last administrator cannot delete the account; that refusal is shown on the page itself. */
export function useDeleteAccount(user: User) {
  const leave = useLeaveToLogin()
  const [confirming, setConfirming] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const action = useAsyncAction((error) => deleteRefusal(error).text)
  const remove = () =>
    action.run(async () => {
      const deleted = await deleteOrRefuse((text) => {
        setRefusal(text)
        setConfirming(false)
        action.setPending(false)
      })
      if (deleted) leave(can(user.role, 'actForOwnMasterOnly') ? 'disabled' : 'deleted')
    })
  return { confirming, setConfirming, refusal, action, remove }
}

/** Deletes the account; the last administrator is refused with a message instead of an error. */
async function deleteOrRefuse(onLastAdmin: (text: string) => void): Promise<boolean> {
  try {
    await authApi.deleteAccount({ auth: true })
    return true
  } catch (error) {
    const result = deleteRefusal(error)
    if (!result.lastAdmin) throw error
    onLastAdmin(result.text)
    return false
  }
}

type Deletion = ReturnType<typeof useDeleteAccount>

export function AccountSection({ user, deletion, busy }: { user: User; deletion: Deletion; busy: boolean }) {
  return (
    <>
      <section className="settings__block">
        <h2>Аккаунт</h2>
        {deletion.refusal ? <ErrorMessage>{deletion.refusal}</ErrorMessage> : null}
        <Button variant="danger" disabled={busy} onClick={() => deletion.setConfirming(true)}>
          Удалить аккаунт
        </Button>
      </section>
      {deletion.confirming ? <DeleteDialog user={user} deletion={deletion} /> : null}
    </>
  )
}

function DeleteDialog({ user, deletion }: { user: User; deletion: Deletion }) {
  return (
    <ConfirmDialog
      title="Удалить аккаунт"
      action={deletion.action}
      {...DELETE_LABELS}
      onConfirm={() => void deletion.remove()}
      onClose={() => deletion.setConfirming(false)}
      cancelFirst
    >
      <p className="settings__note">{deleteWarning(user.role)}</p>
    </ConfirmDialog>
  )
}
