import { z } from 'zod'
import { isApiError } from '@/api/http.ts'
import { personnelApi } from '@/api/personnel.ts'
import type { Personnel, Service, ServiceCreateRequest, ServicePatch } from '@/api/types.ts'
import { rateLimitText, rateLimitUntilText, readFormFailure } from '@/features/entry/form.ts'

/** Catalogue prices in this product are in BYN when the organization has no currency yet. */
export const defaultServiceCurrency = 'BYN'

const durationOverlap = 'The new duration overlaps other bookings of the same master'
const oneMaster = 'A service belongs to exactly one master'
const futureBookingsPrefix = 'Active bookings exist; reschedule or cancel them first'
const unknownService = 'Unknown service for this organization'

export const durationOverlapText = 'Время накладывается на следующую запись этого мастера.'
export const oneMasterText = 'У услуги может быть только один мастер.'
export const futureBookingsText =
  'У мастера есть будущие записи на эту услугу. Сначала перенесите или отмените их.'

const fieldCopy: Record<string, string> = {
  'String should have at least 1 character': 'Укажите название',
  'String should have at most 200 characters': 'Название не длиннее 200 символов',
  'Input should be greater than 0': 'Укажите длительность в минутах',
  'Input should be greater than or equal to 0': 'Укажите цену',
  'String should have at least 3 characters': 'Укажите валюту тремя буквами',
  'String should have at most 3 characters': 'Укажите валюту тремя буквами',
}

export const serviceSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название').max(200, 'Название не длиннее 200 символов'),
  duration_minutes: z.string().trim().superRefine((value, ctx) => {
    if (!/^[1-9]\d*$/.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Укажите длительность в минутах' })
    }
  }),
  cost: z.string().trim().superRefine((value, ctx) => {
    if (value === '') {
      ctx.addIssue({ code: 'custom', message: 'Укажите цену' })
      return
    }
    if (!/^\d+([.,]\d+)?$/.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Укажите цену' })
      return
    }
    if (!/^\d+([.,]\d{1,2})?$/.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Не больше двух знаков после запятой' })
    }
  }),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'Укажите валюту тремя буквами'),
  active: z.boolean(),
  personnel_id: z.string().min(1, 'Выберите мастера'),
})

export type ServiceFormValues = z.infer<typeof serviceSchema>

export type ServiceSaveFailure =
  | { kind: 'overlap'; text: string }
  | { kind: 'fields'; fields: Record<string, string> }
  | { kind: 'text'; text: string }

export function blankService(currency: string, personnelId = ''): ServiceFormValues {
  return {
    name: '',
    duration_minutes: '60',
    cost: '',
    currency: currency || defaultServiceCurrency,
    active: true,
    personnel_id: personnelId,
  }
}

export function costInput(cost: number): string {
  const value = typeof cost === 'number' ? cost : Number(cost)
  if (!Number.isFinite(value)) return ''
  return String(value)
}

function sameMoney(left: number, right: number): boolean {
  if (!Number.isFinite(left) || !Number.isFinite(right)) return false
  return left.toFixed(2) === right.toFixed(2)
}

/** The service has exactly one master, or nobody. Several masters stay unselected. */
export function soleMasterId(serviceId: string, people: readonly Personnel[]): string {
  const owners = people.filter((person) => (person.service_ids ?? []).includes(serviceId))
  return owners.length === 1 ? owners[0].id : ''
}

export function masterNames(serviceId: string, people: readonly Personnel[]): string[] {
  return people
    .filter((person) => (person.service_ids ?? []).includes(serviceId))
    .map((person) => person.name)
    .filter((name) => name.trim() !== '')
}

export function valuesFromService(service: Service, people: readonly Personnel[]): ServiceFormValues {
  return {
    name: service.name,
    duration_minutes: String(service.duration_minutes),
    cost: costInput(service.cost),
    currency: service.currency,
    active: service.active,
    personnel_id: soleMasterId(service.id, people),
  }
}

function parsedCost(value: string): number {
  return Number(value.replace(',', '.'))
}

/** Changed catalogue fields only. Currency is set at creation and is never patched. */
export function servicePatch(service: Service, values: ServiceFormValues): ServicePatch | null {
  const patch: ServicePatch = {}
  if (values.name !== service.name) patch.name = values.name
  const minutes = Number(values.duration_minutes)
  if (minutes !== service.duration_minutes) patch.duration_minutes = minutes
  const cost = parsedCost(values.cost)
  const currentCost = typeof service.cost === 'number' ? service.cost : Number(service.cost)
  if (!sameMoney(cost, currentCost)) patch.cost = cost
  if (values.active !== service.active) patch.active = values.active
  return Object.keys(patch).length === 0 ? null : patch
}

export function serviceCreateBody(organizationId: string, values: ServiceFormValues): ServiceCreateRequest {
  return {
    organization_id: organizationId,
    name: values.name,
    duration_minutes: Number(values.duration_minutes),
    cost: parsedCost(values.cost),
    currency: values.currency,
  }
}

function localizeField(message: string): string {
  const text = message.replace(/^Value error,\s*/i, '').trim()
  return fieldCopy[text] ?? text
}

/** The 409s this form explains in its own words; null for any other conflict. */
function conflictFailure(detail: string): ServiceSaveFailure | null {
  if (detail === durationOverlap) return { kind: 'overlap', text: durationOverlapText }
  if (detail === oneMaster) return { kind: 'text', text: oneMasterText }
  if (detail.startsWith(futureBookingsPrefix)) return { kind: 'text', text: futureBookingsText }
  return null
}

function localizedFields(fields: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(fields).map(([name, message]) => [name, localizeField(message)]))
}

export function serviceSaveFailure(error: unknown): ServiceSaveFailure {
  const conflict = isApiError(error) && error.status === 409 ? conflictFailure(error.detail.trim()) : null
  if (conflict) return conflict
  const failure = readFormFailure(error)
  if (failure.kind === 'fields') return { kind: 'fields', fields: localizedFields(failure.fields) }
  if (failure.kind === 'rate') return { kind: 'text', text: rateLimitUntilText(failure.until) }
  if (failure.kind === 'text') {
    const detail = failure.text.trim()
    if (detail === unknownService) return { kind: 'text', text: 'Эта услуга не относится к организации.' }
    return { kind: 'text', text: detail || 'Запрос не выполнен' }
  }
  return { kind: 'text', text: 'Запрос не выполнен' }
}

export function serviceListError(error: unknown, fallback = 'Не удалось загрузить услуги'): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 429) return rateLimitText(error.retryAfter ?? 0)
  return error.detail || fallback
}

export function deleteServiceError(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 429) return rateLimitText(error.retryAfter ?? 0)
  if (error.status === 404) return 'Услуга уже удалена'
  return error.detail || 'Услуга не удалена'
}

const pageGuard = 20

export async function loadOrganizationPersonnel(signal?: AbortSignal): Promise<Personnel[]> {
  const items: Personnel[] = []
  const seen = new Set<string>()
  let cursor: string | null = null
  let guard = 0
  do {
    const page = await personnelApi.list({ cursor, limit: 50 }, { auth: true, signal })
    for (const person of page.items ?? []) {
      if (!person?.id || seen.has(person.id)) continue
      seen.add(person.id)
      items.push(person)
    }
    const next = page.next_cursor || null
    if (next === cursor) break
    cursor = next
    guard += 1
  } while (cursor && guard < pageGuard)
  return items
}

/**
 * One master per service. Other masters lose this service first, then the chosen master
 * receives the current set plus this id. A 409 leaves the previous assignment in place
 * when the first removal is refused.
 */
export async function assignServiceToMaster(serviceId: string, personnelId: string): Promise<void> {
  const people = await loadOrganizationPersonnel()
  const owners = people.filter((person) => (person.service_ids ?? []).includes(serviceId))
  if (owners.length === 1 && owners[0].id === personnelId) return

  for (const owner of owners) {
    if (owner.id === personnelId) continue
    const remaining = (owner.service_ids ?? []).filter((id) => id !== serviceId)
    await personnelApi.replaceServices(owner.id, remaining, { auth: true })
  }

  const fresh = await personnelApi.getById(personnelId, { auth: true })
  const ids = fresh.service_ids ?? []
  if (ids.includes(serviceId)) return
  await personnelApi.replaceServices(personnelId, [...ids, serviceId], { auth: true })
}
