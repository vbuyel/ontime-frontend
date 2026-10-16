import { z } from 'zod'
import { changedFields, isApiError } from '@/api/http.ts'
import type { Organization, OrganizationPatch } from '@/api/types.ts'
import { readFormFailure, type FormFailure } from '@/features/entry/form.ts'
import {
  addressFieldsObject,
  addressPatch,
  addressValuesFrom,
  isAddress,
  refineAddressFields,
} from '@/features/settings/addressForm.ts'
import { isSlotStep, slotSteps } from '@/features/settings/copy.ts'

const slotStepValues = slotSteps.map(String)

export const organizationSchema = z
  .object({
    name: z.string().trim().min(1, 'Укажите название').max(200, 'Название не длиннее 200 символов'),
    timezone: z.string().min(1, 'Выберите часовой пояс'),
    slot_step_minutes: z.string().refine((value) => slotStepValues.includes(value), 'Выберите шаг слота из списка'),
    min_lead_minutes: z.string().trim().superRefine((value, ctx) => {
      if (!/^(0|[1-9]\d*)$/.test(value)) {
        ctx.addIssue({ code: 'custom', message: 'Укажите целое число минут от 0' })
        return
      }
      if (Number(value) > 43_200) {
        ctx.addIssue({ code: 'custom', message: 'Зазор не больше 43200 минут' })
      }
    }),
  })
  .merge(addressFieldsObject)
  .superRefine(refineAddressFields)

export type OrganizationValues = z.infer<typeof organizationSchema>

export function organizationValues(organization: Organization): OrganizationValues {
  return {
    name: organization.name,
    timezone: organization.timezone,
    slot_step_minutes: String(organization.slot_step_minutes),
    min_lead_minutes: String(organization.min_lead_minutes),
    ...addressValuesFrom(organization.address),
  }
}

export function organizationReady(organization: Organization): boolean {
  return (
    organization.name.trim() !== '' &&
    organization.timezone.trim() !== '' &&
    isSlotStep(organization.slot_step_minutes) &&
    Number.isInteger(organization.min_lead_minutes) &&
    organization.min_lead_minutes >= 0 &&
    (organization.address == null || isAddress(organization.address))
  )
}

type ScheduleSettings = Required<Pick<Organization, 'name' | 'timezone' | 'slot_step_minutes' | 'min_lead_minutes'>>

function scheduleSettings(organization: Organization): ScheduleSettings {
  const { name, timezone, slot_step_minutes, min_lead_minutes } = organization
  return { name, timezone, slot_step_minutes, min_lead_minutes }
}

export function organizationChanges(current: Organization, values: OrganizationValues): OrganizationPatch | null {
  const step = Number(values.slot_step_minutes)
  if (!isSlotStep(step)) return null
  const next: ScheduleSettings = {
    name: values.name.trim(),
    timezone: values.timezone,
    slot_step_minutes: step,
    min_lead_minutes: Number(values.min_lead_minutes),
  }
  const changes: OrganizationPatch = changedFields(scheduleSettings(current), next)
  const addressChange = addressPatch(current.address, values)
  if (addressChange !== undefined) changes.address = addressChange
  return Object.keys(changes).length === 0 ? null : changes
}

const fieldCopy: Record<string, string> = {
  'Unknown timezone': 'Выберите часовой пояс из списка',
  'String should have at least 1 character': 'Укажите название',
  'String should have at most 200 characters': 'Название не длиннее 200 символов',
  'Input should be a valid integer': 'Укажите целое число минут от 0',
  'Input should be greater than or equal to 0': 'Укажите целое число минут от 0',
  'Input should be less than or equal to 43200': 'Зазор не больше 43200 минут',
  'Input should be 5, 10, 15, 20, 30 or 60': 'Выберите шаг слота из списка',
  'country must be an ISO 3166-1 alpha-2 code': 'Укажите код страны (например BY)',
}

function localizeOrg(message: string): string {
  const text = message.replace(/^Value error,\s*/i, '').trim()
  return fieldCopy[text] ?? text
}

export function organizationFailure(error: unknown): FormFailure {
  const failure = readFormFailure(error)
  if (failure.kind === 'fields') {
    return {
      kind: 'fields',
      fields: Object.fromEntries(Object.entries(failure.fields).map(([name, message]) => [name, localizeOrg(message)])),
    }
  }
  if (failure.kind === 'text') return { kind: 'text', text: localizeOrg(failure.text) }
  return failure
}

export function archiveFailure(error: unknown): string {
  if (!isApiError(error) || error.status === 0) return 'Нет соединения с сервером'
  if (error.status === 429) return 'Слишком много попыток.'
  return error.detail || 'Организация не архивирована'
}
