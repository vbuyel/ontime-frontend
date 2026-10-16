import { z } from 'zod'
import { isApiError } from '@/api/http.ts'
import type { AccountUpdate } from '@/api/types.ts'
import { emailSchema, passwordSchema, readFormFailure, type FormFailure } from '@/features/entry/form.ts'

export const profileSchema = z.object({
  email: emailSchema,
  current_password: z.string(),
  new_password: z.string(),
})

export type ProfileValues = z.infer<typeof profileSchema>

const wrongPassword = 'Current password is incorrect'
const emailTaken = 'Email already registered'

export function profileChanges(currentEmail: string, values: ProfileValues): AccountUpdate | null {
  const emailChanged = values.email !== currentEmail
  const passwordChanged = values.new_password.length > 0
  if (!emailChanged && !passwordChanged) return null
  return {
    current_password: values.current_password,
    email: emailChanged ? values.email : undefined,
    new_password: passwordChanged ? values.new_password : undefined,
  }
}

type ClientError = { field: keyof ProfileValues; message: string } | { message: string }

export function profileClientError(currentEmail: string, values: ProfileValues): ClientError | null {
  const changes = profileChanges(currentEmail, values)
  if (!changes) return { message: 'Измените почту или пароль' }
  if (values.current_password.length === 0) {
    return { field: 'current_password', message: 'Введите текущий пароль' }
  }
  if (changes.new_password !== undefined) {
    const parsed = passwordSchema.safeParse(values.new_password)
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Пароль должен быть от 10 до 72 символов'
      return { field: 'new_password', message }
    }
  }
  return null
}

export function profileFailure(error: unknown): FormFailure {
  if (isApiError(error) && error.status === 422 && error.detail.trim() === wrongPassword) {
    return { kind: 'fields', fields: { current_password: 'Неверный текущий пароль' } }
  }
  if (isApiError(error) && error.status === 409 && error.detail.trim() === emailTaken) {
    return { kind: 'fields', fields: { email: 'Эта почта уже зарегистрирована' } }
  }
  return readFormFailure(error)
}

export function deleteRefusal(error: unknown): { lastAdmin: boolean; text: string } {
  if (!isApiError(error) || error.status === 0) {
    return { lastAdmin: false, text: 'Нет соединения с сервером' }
  }
  if (error.status === 409 && error.detail.toLowerCase().includes('last administrator')) {
    return {
      lastAdmin: true,
      text: 'Удаление невозможно: вы последний администратор организации. Сначала удалите организацию.',
    }
  }
  if (error.status === 429) return { lastAdmin: false, text: 'Слишком много попыток.' }
  return { lastAdmin: false, text: error.detail || 'Аккаунт не удалён' }
}

export const nameSchema = z.object({
  first_name: z.string().trim().min(1, 'Укажите имя').max(100, 'Имя не длиннее 100 символов'),
  last_name: z.string().trim().min(1, 'Укажите фамилию').max(100, 'Фамилия не длиннее 100 символов'),
})

export type NameValues = z.infer<typeof nameSchema>
