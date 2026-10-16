import { useState } from 'react'
import { useForm, type UseFormReturn } from 'react-hook-form'
import { authApi } from '@/api/auth.ts'
import type { AccountUpdate, User } from '@/api/types.ts'
import type { FormFailure } from '@/features/entry/form.ts'
import { zodResolver } from '@/auth/zodResolver.ts'
import { useFormBanner } from '@/features/entry/useFormBanner.ts'
import { useLeaveToLogin } from '@/features/settings/notice.ts'
import {
  profileChanges,
  profileClientError,
  profileFailure,
  profileSchema,
  type ProfileValues,
} from '@/features/settings/profileForm.ts'

export type AccountForm = UseFormReturn<ProfileValues>

/** The server calls the new password "password". */
const PASSWORD_ALIAS = { password: 'new_password' }

function useProfileForm(user: User): AccountForm {
  return useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { email: user.email, current_password: '', new_password: '' },
  })
}

/** Checks the form before sending; true when it may be sent. */
function checkDraft(user: User, values: ProfileValues, form: AccountForm, showText: (text: string) => void): boolean {
  const clientError = profileClientError(user.email, values)
  if (clientError && 'field' in clientError) form.setError(clientError.field, { message: clientError.message })
  else if (clientError) showText(clientError.message)
  return clientError === null
}

/** Sends the update; the failure (if any) comes back as a value. */
async function send(body: AccountUpdate): Promise<FormFailure | null> {
  try {
    await authApi.updateMe(body, { auth: true })
    return null
  } catch (error) {
    return profileFailure(error)
  }
}

/**
 * Email and password changes. A new password ends every session (so this one leaves for
 * the login page); a new email only takes effect after the link in the letter.
 */
export function useAccountForm(user: User) {
  const notice = useFormBanner('Запрос не выполнен')
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const form = useProfileForm(user)
  const leave = useLeaveToLogin()
  async function onSubmit(values: ProfileValues) {
    if (notice.paused) return
    notice.setBanner(null)
    if (!checkDraft(user, values, form, notice.showText)) return
    const changes = profileChanges(user.email, values)
    const sent = await send(changes ?? { current_password: values.current_password })
    if (sent !== null) return notice.showFailure(sent, form, PASSWORD_ALIAS)
    if (changes?.new_password === undefined) {
      setPendingEmail(values.email)
      return form.reset({ email: user.email, current_password: '', new_password: '' })
    }
    leave(changes.email === undefined ? 'password' : 'password-email')
  }
  return { form, notice, pendingEmail, onSubmit: form.handleSubmit(onSubmit) }
}

export type AccountFormState = ReturnType<typeof useAccountForm>
