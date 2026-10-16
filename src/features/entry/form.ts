import { useEffect, useState } from 'react'
import type { FieldPath, FieldValues, UseFormReturn } from 'react-hook-form'
import { z } from 'zod'
import { authApi } from '@/api/auth.ts'
import { isApiError, type ApiError } from '@/api/http.ts'
import type { LegalForm, User } from '@/api/types.ts'

const passwordEncoder = new TextEncoder()

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Укажите почту')
  .pipe(z.email('Укажите почту'))

export const passwordHint = 'От 10 до 72 символов'

const passwordLengthMessage = 'Пароль должен быть от 10 до 72 символов'

function characterCount(value: string): number {
  return Array.from(value).length
}

export const passwordSchema = z
  .string()
  .refine((value) => value.length > 0, 'Введите пароль')
  .refine((value) => {
    if (value.length === 0) return true
    const count = characterCount(value)
    return count >= 10 && count <= 72
  }, passwordLengthMessage)
  .refine((value) => {
    if (value.length === 0) return true
    return passwordEncoder.encode(value).length <= 72
  }, 'Пароль слишком длинный')

function confirmPassword(value: { password: string; password_confirmation: string }, ctx: z.RefinementCtx) {
  if (value.password_confirmation.length === 0) {
    ctx.addIssue({
      code: 'custom',
      path: ['password_confirmation'],
      message: 'Повторите пароль',
    })
    return
  }
  if (value.password !== value.password_confirmation) {
    ctx.addIssue({
      code: 'custom',
      path: ['password_confirmation'],
      message: 'Пароли не совпадают',
    })
  }
}

export const customerSchema = z
  .object({
    first_name: z.string().trim().min(1, 'Укажите имя').max(100, 'Имя не длиннее 100 символов'),
    last_name: z.string().trim().min(1, 'Укажите фамилию').max(100, 'Фамилия не длиннее 100 символов'),
    phone: z.string().trim().min(1, 'Укажите телефон'),
    email: emailSchema,
    password: passwordSchema,
    password_confirmation: z.string(),
  })
  .superRefine(confirmPassword)

/** Today as `YYYY-MM-DD` in the browser's zone (the value format of `<input type="date">`). */
export function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const countrySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'Укажите код страны (например BY)')

const citySchema = z.string().trim().min(1, 'Укажите город').max(120, 'Город не длиннее 120 символов')
const streetSchema = z.string().trim().min(1, 'Укажите улицу').max(200, 'Улица не длиннее 200 символов')
const buildingSchema = z.string().trim().min(1, 'Укажите дом').max(40, 'Дом не длиннее 40 символов')

const legalAddressShape = {
  legal_country: countrySchema,
  legal_city: citySchema,
  legal_street: streetSchema,
  legal_building: buildingSchema,
}

/** An individual entrepreneur (ИП) has no legal address: those fields are left unchecked. */
const noLegalAddressShape = {
  legal_country: z.string(),
  legal_city: z.string(),
  legal_street: z.string(),
  legal_building: z.string(),
}

const organizationShape = {
  organization_name: z.string().trim().min(1, 'Укажите название').max(200, 'Название не длиннее 200 символов'),
  unp: z
    .string()
    .trim()
    .min(1, 'Укажите УНП')
    .regex(/^\d{9}$/, 'УНП — 9 цифр'),
  registration_date: z
    .string()
    .min(1, 'Укажите дату регистрации')
    .refine((value) => value <= todayIso(), 'Дата регистрации не может быть в будущем'),
}

const actualAddressShape = {
  country: countrySchema,
  city: citySchema,
  street: streetSchema,
  building: buildingSchema,
}

const accountShape = {
  timezone: z.string().min(1, 'Выберите часовой пояс'),
  email: emailSchema,
  password: passwordSchema,
  password_confirmation: z.string(),
}

export function businessSchema(legalForm: LegalForm) {
  const legalShape = legalForm === 'legal_entity' ? legalAddressShape : noLegalAddressShape
  return z
    .object({ ...organizationShape, ...legalShape, ...actualAddressShape, ...accountShape })
    .superRefine(confirmPassword)
}

export const forgotSchema = z.object({
  email: emailSchema,
})

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    password_confirmation: z.string(),
  })
  .superRefine(confirmPassword)

export type CustomerValues = z.infer<typeof customerSchema>
export type BusinessValues = z.infer<ReturnType<typeof businessSchema>>
export type ForgotValues = z.infer<typeof forgotSchema>
export type NewPasswordValues = z.infer<typeof newPasswordSchema>

const FIELD_COPY: Record<string, string> = {
  'Password is too common or too easy to guess': 'Пароль слишком простой или распространённый',
  'Password must be at least 10 characters long': 'Пароль должен быть от 10 до 72 символов',
  'Password must be at most 72 bytes long (UTF-8)': 'Пароль слишком длинный',
  'Invalid phone number': 'Укажите телефон в международном формате',
  'Phone number is required': 'Укажите телефон',
  'Unknown timezone': 'Выберите часовой пояс из списка',
  'UNP must be 9 digits': 'УНП — 9 цифр',
  'Registration date cannot be in the future': 'Дата регистрации не может быть в будущем',
  'Address must include city, street and building': 'Укажите город, улицу и дом',
  'Legal address is required for a legal entity': 'Укажите юридический адрес',
}

const PHONE_TAKEN = 'A customer with this phone already exists'
const EMAIL_TAKEN = 'Email already registered'
const INVITE_INVALID = 'Invalid or expired invitation'
const RESET_INVALID = 'Invalid or expired reset token'

function localizeField(message: string): string {
  const text = message.replace(/^Value error,\s*/i, '').trim()
  if (/valid email address/i.test(text)) return 'Укажите почту'
  return FIELD_COPY[text] ?? text
}

export type FormFailure =
  | { kind: 'fields'; fields: Record<string, string> }
  | { kind: 'text'; text: string }
  | { kind: 'phone' }
  | { kind: 'email' }
  | { kind: 'rate'; until: number }
  | { kind: 'link'; text: string }

const LINK_TEXT = {
  invitation: 'Ссылка просрочена или уже использована. Попросите новое приглашение.',
  reset: 'Ссылка недействительна или уже использована.',
} as const

function rateUntil(error: ApiError): number {
  const wait = error.retryAfter ?? 0
  return Date.now() + Math.max(0, wait) * 1000
}

function conflictFailure(error: ApiError, detail: string): FormFailure | null {
  if (error.status !== 409) return null
  if (detail === PHONE_TAKEN) return { kind: 'phone' }
  return detail === EMAIL_TAKEN ? { kind: 'email' } : null
}

function fieldFailure(error: ApiError, token?: keyof typeof LINK_TEXT): FormFailure | null {
  const fields = Object.fromEntries(
    Object.entries(error.fields).map(([name, message]) => [name, localizeField(message)]),
  )
  if (Object.keys(fields).length === 0) return null
  if (token && fields.token && !fields.password && !fields.new_password) {
    return { kind: 'link', text: LINK_TEXT[token] }
  }
  return { kind: 'fields', fields }
}

function invalidLinkFailure(error: ApiError, detail: string, token?: keyof typeof LINK_TEXT): FormFailure | null {
  if (error.status !== 422) return null
  if (token === 'invitation' && detail === INVITE_INVALID) return { kind: 'link', text: LINK_TEXT.invitation }
  if (token === 'reset' && detail === RESET_INVALID) return { kind: 'link', text: LINK_TEXT.reset }
  return null
}

function passwordFailure(error: ApiError, detail: string): FormFailure | null {
  if (error.status !== 422) return null
  if (!/^password\b/i.test(detail.replace(/^Value error,\s*/i, ''))) return null
  const text = localizeField(detail)
  return { kind: 'fields', fields: { password: text, new_password: text } }
}

export function readFormFailure(error: unknown, token?: keyof typeof LINK_TEXT): FormFailure {
  if (!isApiError(error) || error.status === 0) return { kind: 'text', text: 'Нет соединения с сервером' }
  if (error.status === 429) return { kind: 'rate', until: rateUntil(error) }
  const detail = error.detail.trim()
  return (
    conflictFailure(error, detail) ??
    fieldFailure(error, token) ??
    invalidLinkFailure(error, detail, token) ??
    passwordFailure(error, detail) ?? { kind: 'text', text: detail ? localizeField(detail) : 'Запрос не выполнен' }
  )
}

export function applyFieldNotice<T extends FieldValues>(
  form: UseFormReturn<T>,
  fields: Record<string, string>,
  aliases?: Record<string, string>,
): boolean {
  let assigned = false
  const current = form.getValues()
  for (const [field, message] of Object.entries(fields)) {
    const target = aliases?.[field] ?? field
    if (!Object.hasOwn(current, target)) continue
    form.setError(target as FieldPath<T>, { message })
    assigned = true
  }
  return assigned
}

export type Banner =
  { kind: 'text'; text: string } | { kind: 'phone' } | { kind: 'email' } | { kind: 'rate'; until: number }

export function bannerFrom(failure: FormFailure): Banner | null {
  if (failure.kind === 'text') return failure
  if (failure.kind === 'phone' || failure.kind === 'email' || failure.kind === 'rate') return failure
  return null
}

export function rateLimitText(seconds: number): string {
  return seconds > 0 ? `Слишком много попыток. Повторите через ${seconds} с.` : 'Слишком много попыток.'
}

/** The rate-limit text for a lock that ends at `until` (ms since epoch). */
export function rateLimitUntilText(until: number): string {
  return rateLimitText(Math.max(0, Math.ceil((until - Date.now()) / 1000)))
}

export function useCountdown(until: number | null): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (until == null || until <= Date.now()) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [until])

  if (until == null) return 0
  return Math.max(0, Math.ceil((until - now) / 1000))
}

export function browserTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (zone) return zone
  } catch {
    // The browser did not report a zone. UTC is a valid IANA name.
  }
  return 'UTC'
}

export function timeZoneOptions(selected: string): readonly { value: string; label: string }[] {
  let zones: string[]
  try {
    zones = Intl.supportedValuesOf('timeZone')
  } catch {
    zones = ['UTC']
  }
  if (!zones.includes(selected)) zones = [selected, ...zones]
  return zones.map((zone) => ({ value: zone, label: zone }))
}

const emailConfirmFlights = new Map<string, Promise<User>>()

/** One request per token. A second call joins the first, so a one-time link is not spent twice. */
export function confirmEmailLink(token: string): Promise<User> {
  const existing = emailConfirmFlights.get(token)
  if (existing) return existing
  const flight = authApi.confirmEmail({ token })
  emailConfirmFlights.set(token, flight)
  void flight.then(
    () => undefined,
    () => {
      if (emailConfirmFlights.get(token) === flight) emailConfirmFlights.delete(token)
    },
  )
  return flight
}

const CONFIRMED_EMAIL_KEY = 'ontime.confirmed-email'

export function rememberConfirmedEmail(token: string) {
  try {
    sessionStorage.setItem(CONFIRMED_EMAIL_KEY, token)
  } catch {
    // Private mode can reject storage. The success screen still shows in this visit.
  }
}

export function emailAlreadyConfirmed(token: string): boolean {
  try {
    return sessionStorage.getItem(CONFIRMED_EMAIL_KEY) === token
  } catch {
    return false
  }
}

export type ConfirmFailure =
  { kind: 'invalid' } | { kind: 'taken' } | { kind: 'offline' } | { kind: 'rate'; until: number }

export function confirmFailure(error: unknown): ConfirmFailure {
  if (!isApiError(error) || error.status === 0 || error.status >= 500) return { kind: 'offline' }
  if (error.status === 429) return { kind: 'rate', until: rateUntil(error) }
  if (error.status === 409) return { kind: 'taken' }
  return { kind: 'invalid' }
}
