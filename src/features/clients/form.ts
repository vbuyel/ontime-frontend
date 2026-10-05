import { z } from 'zod'
import { isApiError } from '@/api/http.ts'
import type { Booking, Customer, CustomerCreateRequest, CustomerPatch } from '@/api/types.ts'
import { rateLimitText, readFormFailure } from '@/features/entry/form.ts'

export const clientSchema = z.object({
  first_name: z.string().trim().min(1, 'Укажите имя').max(100, 'Имя не длиннее 100 символов'),
  last_name: z.string().trim().min(1, 'Укажите фамилию').max(100, 'Фамилия не длиннее 100 символов'),
  phone: z
    .string()
    .trim()
    .min(1, 'Укажите телефон')
    .max(40, 'Телефон слишком длинный'),
  email: z.string().trim().superRefine((value, ctx) => {
    if (value === '') return
    if (!z.email().safeParse(value).success) {
      ctx.addIssue({ code: 'custom', message: 'Укажите почту' })
    }
  }),
})

export type ClientFormValues = z.infer<typeof clientSchema>

export const sharedProfileReason =
  'Телефон и почту нельзя изменить: у клиента свой аккаунт или он есть в другой организации. Их меняет сам клиент. Имя и фамилия в этом случае тоже закрыты.'

export const activeClientReason =
  'У клиента есть активные записи. Удаление недоступно, пока они не завершатся или не будут отменены.'

const phoneTaken = 'A customer with this phone already exists'
const sharedProfile =
  'This client has their own account or is shared with another business; only the client can change their data'
const activeBookings = 'The client has active bookings; cancel them before deleting the client'

export type ClientSaveFailure =
  | { kind: 'locked'; text: string }
  | { kind: 'fields'; fields: Record<string, string> }
  | { kind: 'text'; text: string }

export function blankClient(initial?: Partial<ClientFormValues>): ClientFormValues {
  return {
    first_name: initial?.first_name ?? '',
    last_name: initial?.last_name ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
  }
}

export function valuesFromCustomer(customer: Customer): ClientFormValues {
  return {
    first_name: customer.first_name,
    last_name: customer.last_name,
    phone: customer.phone,
    email: customer.email ?? '',
  }
}

/**
 * Changed fields only. A locked profile sends nothing: clearing a closed field in the
 * page does not become an empty phone or email in the request.
 */
export function clientPatch(customer: Customer, values: ClientFormValues, locked: boolean): CustomerPatch | null {
  if (locked) return null
  const patch: CustomerPatch = {}
  if (values.first_name !== customer.first_name) patch.first_name = values.first_name
  if (values.last_name !== customer.last_name) patch.last_name = values.last_name
  if (values.phone !== customer.phone) patch.phone = values.phone
  const email = values.email === '' ? null : values.email
  if (email !== (customer.email ?? null)) patch.email = email
  return Object.keys(patch).length === 0 ? null : patch
}

export function clientCreateBody(values: ClientFormValues): CustomerCreateRequest {
  return {
    first_name: values.first_name,
    last_name: values.last_name,
    phone: values.phone,
    email: values.email === '' ? null : values.email,
  }
}

export function isSharedProfileError(error: unknown): boolean {
  return isApiError(error) && error.status === 409 && error.detail.trim() === sharedProfile
}

export function clientSaveFailure(error: unknown): ClientSaveFailure {
  if (isSharedProfileError(error)) return { kind: 'locked', text: sharedProfileReason }
  if (isApiError(error) && error.status === 409 && error.detail.trim() === phoneTaken) {
    return { kind: 'fields', fields: { phone: 'Клиент с этим телефоном уже есть' } }
  }
  const failure = readFormFailure(error)
  if (failure.kind === 'fields') return failure
  if (failure.kind === 'phone') return { kind: 'fields', fields: { phone: 'Клиент с этим телефоном уже есть' } }
  if (failure.kind === 'rate') {
    return { kind: 'text', text: rateLimitText(Math.max(0, Math.ceil((failure.until - Date.now()) / 1000))) }
  }
  if (failure.kind === 'text') return failure
  return { kind: 'text', text: 'Запрос не выполнен' }
}

export function deleteClientError(error: unknown): { active: boolean; text: string } {
  if (!isApiError(error) || error.status === 0) {
    return { active: false, text: 'Нет соединения с сервером' }
  }
  if (error.status === 429) {
    return { active: false, text: rateLimitText(error.retryAfter ?? 0) }
  }
  const detail = error.detail.trim()
  if (error.status === 409 && (detail === activeBookings || /active bookings/i.test(detail))) {
    return {
      active: true,
      text: activeClientReason,
    }
  }
  if (error.status === 403 && detail === 'Insufficient permissions') {
    return { active: false, text: 'Недостаточно прав.' }
  }
  return { active: false, text: detail || 'Клиент не удалён' }
}

/** Same rule as delete on the server: a live hold or a confirmed visit that has not ended. */
export function visitBlocksRemoval(booking: Booking, now: number): boolean {
  const end = Date.parse(booking.end)
  if (Number.isNaN(end) || end <= now) return false
  if (booking.status === 'confirmed') return true
  if (booking.status !== 'held') return false
  if (!booking.held_until) return false
  const held = Date.parse(booking.held_until)
  return !Number.isNaN(held) && held >= now
}

export function clientListError(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 422 && /invalid phone/i.test(error.detail)) {
    return 'Укажите телефон в международном формате'
  }
  if (error.status === 429) return rateLimitText(error.retryAfter ?? 0)
  return error.detail || 'Не удалось загрузить клиентов'
}
