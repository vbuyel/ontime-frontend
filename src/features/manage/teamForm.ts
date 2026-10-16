import { z } from 'zod'
import { isApiError } from '@/api/http.ts'
import { bookingsApi } from '@/api/bookings.ts'
import { servicesApi } from '@/api/services.ts'
import type {
  Personnel,
  PersonnelPatch,
  ScheduleExceptionRequest,
  Service,
  Weekday,
  WorkingHours,
  WorkingHoursEntry,
} from '@/api/types.ts'
import { visitBlocksRemoval } from '@/features/clients/form.ts'
import { rateLimitText, rateLimitUntilText, readFormFailure } from '@/features/entry/form.ts'
import { futureBookingsText, oneMasterText } from '@/features/manage/serviceForm.ts'

const emailTaken = 'Email already registered'
const outsideSchedule = 'Active bookings exist outside the new schedule; reschedule or cancel them first'
const futureBookingsPrefix = 'Active bookings exist; reschedule or cancel them first'
const unknownService = 'Unknown service for this organization'
const personnelMissing = 'Personnel not found'
const oneMaster = 'A service belongs to exactly one master'

const fieldCopy: Record<string, string> = {
  'String should have at least 1 character': 'Укажите имя',
  'String should have at most 200 characters': 'Имя не длиннее 200 символов',
  'String should have at most 2000 characters': 'О мастере не длиннее 2000 символов',
  'work_start must be earlier than work_end': 'Начало должно быть раньше конца',
  'work_start and work_end are required for alternate hours': 'Укажите начало и конец',
  'work_start/work_end must be empty for an unavailable day': 'У выходного часы не указываются',
  'Each weekday may appear only once': 'Каждый день недели указывается один раз',
}

export const emailTakenText = 'Эта почта уже зарегистрирована.'
export const dayOffBlockedText =
  'На этот день уже есть записи. Выходной или новые часы не сохранены. Сначала перенесите или отмените эти записи.'
export const futureMasterText =
  'У мастера есть будущие записи. Удаление недоступно, пока они не завершатся или не будут отменены.'

export const weekdayLabels = [
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
  'Воскресенье',
] as const

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Укажите имя').max(200, 'Имя не длиннее 200 символов'),
  bio: z.string().trim().max(2000, 'О мастере не длиннее 2000 символов'),
  /** Optional: an empty field means no e-mail. */
  email: z
    .string()
    .trim()
    .refine((value) => value === '' || z.email().safeParse(value).success, 'Проверьте почту'),
})

/** Under the master's e-mail field: what the address is for. */
export const masterEmailHint =
  'Необязательно. Записи к мастеру появятся в Google Календаре этой почты, когда календарь организации подключён в настройках. Почту видит только администратор.'

/** The e-mail as the API takes it: an empty field is no e-mail. */
export function masterEmail(value: string): string | null {
  const email = value.trim().toLowerCase()
  return email === '' ? null : email
}

export type ProfileValues = z.infer<typeof profileSchema>

export const inviteSchema = z.object({
  email: z.string().trim().superRefine((value, ctx) => {
    if (value === '' || !z.email().safeParse(value).success) {
      ctx.addIssue({ code: 'custom', message: 'Укажите почту' })
    }
  }),
})

export type InviteValues = z.infer<typeof inviteSchema>

export const exceptionSchema = z
  .object({
    day: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Укажите дату'),
    unavailable: z.boolean(),
    work_start: z.string(),
    work_end: z.string(),
  })
  .superRefine((value, ctx) => {
    if (value.unavailable) return
    if (value.work_start === '' || value.work_end === '') {
      ctx.addIssue({ code: 'custom', message: 'Укажите начало и конец', path: ['work_start'] })
      return
    }
    if (value.work_start >= value.work_end) {
      ctx.addIssue({ code: 'custom', message: 'Начало должно быть раньше конца', path: ['work_end'] })
    }
  })

export type ExceptionValues = z.infer<typeof exceptionSchema>

export type DayDraft = {
  start: string
  end: string
}

export type PendingInvite = {
  email: string
  expiresAt: string
}

export type TeamFailure =
  | { kind: 'fields'; fields: Record<string, string> }
  | { kind: 'keep'; text: string }
  | { kind: 'text'; text: string }

const inviteKey = (personnelId: string) => `ontime.team-invite.${personnelId}`

export function profileValues(person: Pick<Personnel, 'name' | 'bio' | 'email'>): ProfileValues {
  return { name: person.name, bio: person.bio ?? '', email: person.email ?? '' }
}

export function personnelPatch(person: Personnel, values: ProfileValues): PersonnelPatch | null {
  const patch: PersonnelPatch = {}
  if (values.name !== person.name) patch.name = values.name
  if (values.bio !== (person.bio ?? '')) patch.bio = values.bio
  const email = masterEmail(values.email)
  if (email !== (person.email ?? null)) patch.email = email
  return Object.keys(patch).length === 0 ? null : patch
}

export function clockInput(value: string | null | undefined): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(value?.trim() ?? '')
  if (!match) return ''
  return `${match[1].padStart(2, '0')}:${match[2]}`
}

export function clockApi(value: string): string {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim())
  if (!match) return value.trim()
  return `${match[1]}:${match[2]}:${match[3] ?? '00'}`
}

export function emptyWeek(): DayDraft[] {
  return weekdayLabels.map(() => ({ start: '', end: '' }))
}

export function weekFromHours(hours: readonly WorkingHours[]): DayDraft[] {
  const days = emptyWeek()
  for (const row of hours) {
    if (row.weekday < 0 || row.weekday > 6) continue
    days[row.weekday] = { start: clockInput(row.work_start), end: clockInput(row.work_end) }
  }
  return days
}

export function sameWeek(days: readonly DayDraft[], hours: readonly WorkingHours[]): boolean {
  return days.every((day, weekday) => {
    const row = hours.find((item) => item.weekday === weekday)
    return day.start === clockInput(row?.work_start) && day.end === clockInput(row?.work_end)
  })
}

/** Empty days are days off and stay out of the week payload. */
export function hoursFromWeek(days: readonly DayDraft[]): { hours: WorkingHoursEntry[] } | { text: string } {
  const hours: WorkingHoursEntry[] = []
  for (let weekday = 0; weekday < days.length; weekday += 1) {
    const day = days[weekday]
    const label = weekdayLabels[weekday] ?? 'День'
    if (!day || (day.start === '' && day.end === '')) continue
    if (day.start === '' || day.end === '') {
      return { text: `У дня «${label}» укажите начало и конец или оставьте оба поля пустыми. Пустой день — выходной.` }
    }
    if (day.start >= day.end) {
      return { text: `У дня «${label}» начало должно быть раньше конца.` }
    }
    hours.push({
      weekday: weekday as Weekday,
      work_start: clockApi(day.start),
      work_end: clockApi(day.end),
    })
  }
  return { hours }
}

export function exceptionBody(values: ExceptionValues): ScheduleExceptionRequest {
  if (values.unavailable) return { day: values.day, unavailable: true }
  return {
    day: values.day,
    unavailable: false,
    work_start: clockApi(values.work_start),
    work_end: clockApi(values.work_end),
  }
}

export function sameIds(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false
  const a = [...left].sort()
  const b = [...right].sort()
  return a.every((id, index) => id === b[index])
}

/** Names of other masters who already perform this service. Empty when it is free or already this master's. */
export function otherMasterNames(serviceId: string, personnelId: string, people: readonly Personnel[]): string[] {
  return people
    .filter((person) => person.id !== personnelId && (person.service_ids ?? []).includes(serviceId))
    .map((person) => person.name.trim())
    .filter((name) => name !== '')
}

export function serviceOwnerNote(names: readonly string[]): string {
  return `услуга мастера ${names.join(', ')}`
}

function localizeField(message: string): string {
  const text = message.replace(/^Value error,\s*/i, '').trim()
  if (/valid email address/i.test(text)) return 'Укажите почту'
  return fieldCopy[text] ?? text
}

/** A 409 from the team endpoints; `keepOnConflict` keeps the user's draft on screen. */
function conflictFailure(detail: string, keepOnConflict: boolean): TeamFailure {
  if (detail === emailTaken) return { kind: 'fields', fields: { email: emailTakenText } }
  if (detail === outsideSchedule) return { kind: 'keep', text: dayOffBlockedText }
  if (detail === unknownService) return { kind: 'text', text: 'Эта услуга не относится к организации.' }
  let text = detail || 'Запрос не выполнен'
  if (detail === oneMaster) text = oneMasterText
  else if (detail.startsWith(futureBookingsPrefix)) text = futureBookingsText
  return keepOnConflict ? { kind: 'keep', text } : { kind: 'text', text }
}

function localizedFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).map(([name, message]) => [name, localizeField(message)]))
}

function textFailure(text: string): TeamFailure {
  const detail = text.trim()
  if (detail === personnelMissing) return { kind: 'text', text: 'Мастер не найден' }
  return { kind: 'text', text: localizeField(detail) || 'Запрос не выполнен' }
}

export function teamSaveFailure(error: unknown, keepOnConflict: boolean): TeamFailure {
  if (isApiError(error) && error.status === 409) return conflictFailure(error.detail.trim(), keepOnConflict)
  const failure = readFormFailure(error)
  if (failure.kind === 'fields') return { kind: 'fields', fields: localizedFields(failure.fields) }
  if (failure.kind === 'email') return { kind: 'fields', fields: { email: emailTakenText } }
  if (failure.kind === 'rate') return { kind: 'text', text: rateLimitUntilText(failure.until) }
  if (failure.kind === 'text') return textFailure(failure.text)
  return { kind: 'text', text: 'Запрос не выполнен' }
}

export function deleteMasterError(error: unknown): { active: boolean; gone: boolean; text: string } {
  if (!isApiError(error) || error.status === 0) return { active: false, gone: false, text: 'Нет соединения с сервером' }
  if (error.status === 429) return { active: false, gone: false, text: rateLimitText(error.retryAfter ?? 0) }
  if (error.status === 404) return { active: false, gone: true, text: 'Мастер уже удалён' }
  const detail = error.detail.trim()
  if (error.status === 409 && (detail.startsWith(futureBookingsPrefix) || /active bookings/i.test(detail))) {
    return { active: true, gone: false, text: futureMasterText }
  }
  return { active: false, gone: false, text: detail || 'Мастер не удалён' }
}

export function teamListError(error: unknown, fallback: string): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 429) return rateLimitText(error.retryAfter ?? 0)
  if (error.status === 404 && error.detail.trim() === personnelMissing) return 'Мастер не найден'
  return error.detail || fallback
}

const pageGuard = 20

export async function loadOrganizationServices(signal?: AbortSignal): Promise<Service[]> {
  const items: Service[] = []
  const seen = new Set<string>()
  let cursor: string | null = null
  let guard = 0
  do {
    const page = await servicesApi.list({ cursor, limit: 50 }, { auth: true, signal })
    for (const service of page.items ?? []) {
      if (!service?.id || seen.has(service.id)) continue
      seen.add(service.id)
      items.push(service)
    }
    const next = page.next_cursor || null
    if (next === cursor) break
    cursor = next
    guard += 1
  } while (cursor && guard < pageGuard)
  items.sort((left, right) => left.name.localeCompare(right.name, 'ru'))
  return items
}

/** Live hold or confirmed visit that has not ended. Stops early once one is found. */
export async function masterHasLiveBooking(personnelId: string, signal?: AbortSignal): Promise<boolean> {
  const from = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  let cursor: string | null = null
  const filter = { personnel_id: personnelId, status: ['held' as const, 'confirmed' as const], from }
  for (let guard = 0; guard < pageGuard; guard += 1) {
    const page = await bookingsApi.list({ ...filter, cursor, limit: 50 }, { auth: true, signal })
    const now = Date.now()
    if ((page.items ?? []).some((booking) => visitBlocksRemoval(booking, now))) return true
    const next = page.next_cursor || null
    if (!next || next === cursor) return false
    cursor = next
  }
  return true
}

export function readPendingInvite(personnelId: string): PendingInvite | null {
  try {
    const raw = localStorage.getItem(inviteKey(personnelId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingInvite>
    if (typeof parsed.email !== 'string' || typeof parsed.expiresAt !== 'string') return null
    const expires = Date.parse(parsed.expiresAt)
    if (Number.isNaN(expires) || expires <= Date.now()) return null
    return { email: parsed.email, expiresAt: parsed.expiresAt }
  } catch {
    return null
  }
}

export function writePendingInvite(personnelId: string, invite: PendingInvite) {
  try {
    localStorage.setItem(inviteKey(personnelId), JSON.stringify(invite))
  } catch {
    // The invitation itself is already sent. The note is only a reminder on this browser.
  }
}

export function clearPendingInvite(personnelId: string) {
  try {
    localStorage.removeItem(inviteKey(personnelId))
  } catch {
    // Ignore a blocked storage write. The form still shows the server answer.
  }
}
