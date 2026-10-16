import type { SlotStep } from '@/api/types.ts'

export const slotSteps = [5, 10, 15, 20, 30, 60] as const satisfies readonly SlotStep[]

export const slotStepOptions = slotSteps.map((step) => ({
  value: String(step),
  label: `${step} минут`,
}))

export function isSlotStep(value: number): value is SlotStep {
  return (slotSteps as readonly number[]).includes(value)
}

const events: Record<string, string> = {
  'booking.held': 'Запись создана',
  'booking.confirmed': 'Запись подтверждена',
  'booking.completed': 'Визит завершён',
  'booking.cancelled': 'Запись отменена',
  'booking.no_show': 'Клиент не пришёл',
  'booking.expired': 'Холд истёк',
  'booking.rescheduled': 'Запись перенесена',
  'organization.deleted': 'Организация архивирована',
  'organization.registered': 'Организация зарегистрирована',
  'user.registered': 'Пользователь зарегистрирован',
  'auth.password_reset': 'Сброс пароля',
  'auth.email_change': 'Смена почты',
  'auth.invitation': 'Приглашение мастера',
  'storage.object_deleted': 'Файл удалён',
  'stripe.event': 'Событие оплаты',
  notice: 'Уведомление',
}

const channels: Record<string, string> = {
  internal: 'В приложении',
  email: 'Письмо',
  telegram: 'Telegram',
}

const delivery: Record<string, string> = {
  queued: 'В очереди',
  sent: 'Отправлено',
  failed: 'Не отправлено',
  delivered: 'Доставлено',
}

const tokens: Record<string, string> = {
  held: 'ожидает подтверждения',
  confirmed: 'подтверждён',
  completed: 'завершён',
  cancelled: 'отменён',
  no_show: 'не пришёл',
  expired: 'истёк',
  on_site: 'на месте',
  prepaid: 'заранее',
  organization_deleted: 'организация архивирована',
  confirmation_timeout: 'истёк срок подтверждения',
  payment_failed: 'нет средств на карте',
  payment_unavailable: 'оплату провести не удалось',
  customer: 'клиент',
  business: 'организация',
  system: 'система',
}

const fields: Record<string, string> = {
  booking_id: 'Запись',
  organization_id: 'Организация',
  customer_id: 'Клиент',
  personnel_id: 'Мастер',
  service_id: 'Услуга',
  user_id: 'Пользователь',
  email: 'Почта',
  name: 'Имя',
  status: 'Статус',
  reason: 'Причина',
  channel: 'Канал',
  kind: 'Событие',
  event: 'Событие',
  payment_type: 'Оплата',
  cancelled_by: 'Кто отменил',
  subject: 'Тема',
  message: 'Текст',
}

const valueKeys = new Set(['status', 'reason', 'channel', 'kind', 'event', 'payment_type', 'cancelled_by'])

export function eventLabel(event: string): string {
  const known = events[event]
  if (known) return known
  const reminder = /^booking\.reminder\.(.+)$/.exec(event)
  if (reminder?.[1] === '24h') return 'Напоминание за 24 часа'
  if (reminder) return 'Напоминание о визите'
  return 'Событие'
}

export function channelLabel(channel: string): string {
  return channels[channel] ?? 'Канал'
}

export function deliveryLabel(status: string): string {
  return delivery[status] ?? 'Статус'
}

/** Readable lines. Objects are expanded so the screen never shows `[object Object]`. */
export function formatAuditData(data: unknown): string {
  const text = formatValue(data).trim()
  return text === '' ? 'Нет данных' : text
}

function formatText(value: string, key?: string): string {
  const text = value.trim()
  if (text === '') return '—'
  return key && valueKeys.has(key) ? tokenLabel(text) : text
}

function formatValue(value: unknown, key?: string): string {
  if (value == null) return '—'
  if (typeof value === 'string') return formatText(value, key)
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '—'
  if (typeof value === 'boolean') return value ? 'да' : 'нет'
  if (Array.isArray(value)) {
    if (value.length === 0) return '—'
    return value.map((item) => formatValue(item)).join('\n')
  }
  if (typeof value === 'object') {
    const lines = Object.entries(value).map(
      ([entryKey, entry]) => `${fieldLabel(entryKey)}: ${formatValue(entry, entryKey)}`,
    )
    return lines.join('\n')
  }
  return '—'
}

function fieldLabel(key: string): string {
  return fields[key] ?? key
}

function tokenLabel(value: string): string {
  if (value in tokens) return tokens[value]
  if (value in channels) return channels[value]
  if (value in delivery) return delivery[value]
  if (value in events) return events[value]
  return eventLabel(value) === 'Событие' ? value : eventLabel(value)
}
