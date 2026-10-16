import { isApiError } from '@/api/http.ts'
import type { Invoice, Subscription, SubscriptionStatus } from '@/api/types.ts'
import { formatReportDay } from '@/features/manage/analytics.ts'
import { formatMoney } from '@/features/visits/format.ts'
import type { StatusTone } from '@/ui/Status.tsx'

const subscriptionStatuses = new Set<SubscriptionStatus>(['trialing', 'active', 'past_due', 'unpaid', 'canceled'])

export const subscriptionStatusView = {
  trialing: { tone: 'pending', label: 'Пробный период' },
  active: { tone: 'success', label: 'Активна' },
  past_due: { tone: 'pending', label: 'Просрочена' },
  unpaid: { tone: 'error', label: 'Не оплачена' },
  canceled: { tone: 'error', label: 'Отменена' },
} as const satisfies Record<SubscriptionStatus, { tone: StatusTone; label: string }>

const invoiceStatusView: Record<string, { tone: StatusTone; label: string }> = {
  draft: { tone: 'pending', label: 'Черновик' },
  open: { tone: 'pending', label: 'Не оплачен' },
  paid: { tone: 'success', label: 'Оплачен' },
  void: { tone: 'error', label: 'Аннулирован' },
  uncollectible: { tone: 'error', label: 'Не взыскан' },
}

/** Written on the screen. The current percent still comes from `penalty_percentage`. */
export const overdueScale = [
  { percent: 20, text: '0–6 дней — надбавка 20%' },
  { percent: 40, text: '7–13 дней — надбавка 40%' },
  { percent: 60, text: '14–27 дней — надбавка 60%' },
] as const

export const overdueDeletion = 'С 28-го дня организация удаляется.'

export type SubscriptionView = {
  status: SubscriptionStatus
  trialEnd: string | null
  daysOverdue: number
  penaltyPercentage: number
  penaltyAmount: string | null
  daysUntilDeletion: number | null
  overdue: boolean
}

export type MonthLine = {
  label: string
  text: string
}

export type MonthQuote = {
  /** Currency shown on screen (BYN when API sent USD). */
  currency: string
  /** Currency from the API response, before display conversion. */
  sourceCurrency: string
  lines: readonly MonthLine[]
  total: string
}

export type InvoiceView = {
  id: string
  period: string
  total: string
  currency: string | null
  status: string
  statusLabel: string
  statusTone: StatusTone
  payable: boolean
  dueAt: string | null
  paidAt: string | null
  penaltyPercentage: number
}

function isWhole(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function moneyText(value: unknown): string | null {
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : null
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text === '' ? null : text
}

/** Organization subscription is priced in BYN on screen (15 / 3 / 0.5 USD → 45 / 9 / 1.5 BYN). */
const USD_TO_BYN = 3

function toDisplayCurrency(amount: string, currency: string): { amount: string; currency: string } {
  const code = currency.trim().toUpperCase()
  if (code !== 'USD') return { amount, currency: currency.trim() }
  const n = Number(amount.replace(',', '.'))
  if (!Number.isFinite(n)) return { amount, currency: currency.trim() }
  const converted = Math.round(n * USD_TO_BYN * 100) / 100
  const text = Number.isInteger(converted) ? String(converted) : String(converted)
  return { amount: text, currency: 'BYN' }
}

/** Format billing money for the subscription screen; USD amounts are shown as BYN ×3. */
export function formatBillingMoney(amount: string | null, currency: string | null): string {
  if (!amount) return formatMoney(null, currency)
  if (!currency) return formatMoney(amount, null)
  const shown = toDisplayCurrency(amount, currency)
  return formatMoney(shown.amount, shown.currency)
}

export function readSubscription(subscription: Subscription): SubscriptionView | null {
  if (!subscriptionStatuses.has(subscription.status)) return null
  if (!isWhole(subscription.days_overdue) || !isWhole(subscription.penalty_percentage)) return null
  if (typeof subscription.is_overdue !== 'boolean') return null
  const deletion = subscription.days_until_data_deletion
  if (deletion !== null && !isWhole(deletion)) return null
  const trialEnd = subscription.trial_end
  if (trialEnd !== null && typeof trialEnd !== 'string') return null
  return {
    status: subscription.status,
    trialEnd,
    daysOverdue: subscription.days_overdue,
    penaltyPercentage: subscription.penalty_percentage,
    penaltyAmount: moneyText(subscription.penalty_amount),
    daysUntilDeletion: deletion,
    overdue: subscription.is_overdue,
  }
}

/**
 * Three month lines and the total, copied from the response.
 * Missing fields stay missing: counts and unit amounts are not multiplied here.
 */
type MonthAmounts = {
  currency: string
  base: string
  personnelUnit: string
  personnelAmount: string
  serviceUnit: string
  serviceAmount: string
  monthly: string
}

/** All month amounts as text, or null when any of them (or the currency) is missing. */
function monthAmounts(subscription: Subscription): MonthAmounts | null {
  const amounts = {
    currency: typeof subscription.currency === 'string' ? subscription.currency.trim() : '',
    base: moneyText(subscription.base_amount),
    personnelUnit: moneyText(subscription.personnel_unit_amount),
    personnelAmount: moneyText(subscription.personnel_amount),
    serviceUnit: moneyText(subscription.service_unit_amount),
    serviceAmount: moneyText(subscription.service_amount),
    monthly: moneyText(subscription.monthly_amount),
  }
  return Object.values(amounts).every(Boolean) ? (amounts as MonthAmounts) : null
}

/** "3 по 9 BYN, сумма 27 BYN" */
function countLine(count: number, unit: string, sum: string, currency: string): string {
  return `${count} по ${formatBillingMoney(unit, currency)}, сумма ${formatBillingMoney(sum, currency)}`
}

export function readMonthQuote(subscription: Subscription): MonthQuote | null {
  const amounts = monthAmounts(subscription)
  if (!amounts) return null
  if (!isWhole(subscription.personnel_count) || !isWhole(subscription.service_count)) return null
  const { currency, base } = amounts
  const masters = countLine(subscription.personnel_count, amounts.personnelUnit, amounts.personnelAmount, currency)
  const services = countLine(subscription.service_count, amounts.serviceUnit, amounts.serviceAmount, currency)
  return {
    currency: toDisplayCurrency(base, currency).currency,
    sourceCurrency: currency,
    total: formatBillingMoney(amounts.monthly, currency),
    lines: [
      { label: 'База администратора', text: formatBillingMoney(base, currency) },
      { label: 'Мастера', text: masters },
      { label: 'Услуги', text: services },
    ],
  }
}

const periodPattern = /^(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})$/

export function invoicePeriodLabel(period: string): string {
  const text = period.trim()
  if (text === '') return 'Период не указан'
  const match = periodPattern.exec(text)
  if (!match) return text
  return `${formatReportDay(match[1] ?? '')} — ${formatReportDay(match[2] ?? '')}`
}

export function readInvoices(value: unknown): InvoiceView[] | null {
  if (!Array.isArray(value)) return null
  const rows: InvoiceView[] = []
  for (const item of value) {
    const row = readInvoice(item)
    if (!row) return null
    rows.push(row)
  }
  return rows
}

function isFilled(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}

/** The invoice fields this screen needs, checked; null when the row is malformed. */
function invoiceBasics(value: unknown): { invoice: Invoice; total: string } | null {
  if (typeof value !== 'object' || value === null) return null
  const invoice = value as Invoice
  if (!isFilled(invoice.id) || !isFilled(invoice.status)) return null
  if (typeof invoice.billing_period !== 'string' || !isWhole(invoice.penalty_percentage)) return null
  const total = moneyText(invoice.total_amount)
  return total ? { invoice, total } : null
}

function readInvoice(value: unknown): InvoiceView | null {
  const basics = invoiceBasics(value)
  if (!basics) return null
  const { invoice, total } = basics
  const currency = typeof invoice.currency === 'string' ? invoice.currency.trim() : ''
  const known = invoiceStatusView[invoice.status]
  return {
    id: invoice.id,
    period: invoicePeriodLabel(invoice.billing_period),
    total: formatBillingMoney(total, currency || null),
    currency: currency ? toDisplayCurrency(total, currency).currency : null,
    status: invoice.status,
    statusLabel: known?.label ?? 'Неизвестный статус',
    statusTone: known?.tone ?? 'pending',
    payable: invoice.status === 'open',
    dueAt: typeof invoice.due_date === 'string' ? invoice.due_date : null,
    paidAt: typeof invoice.paid_at === 'string' ? invoice.paid_at : null,
    penaltyPercentage: invoice.penalty_percentage,
  }
}

export function formatBillingMoment(iso: string | null, timeZone: string | null, zonePending: boolean): string {
  if (!iso) return 'Не указан'
  if (zonePending) return '…'
  if (!timeZone) return 'Часовой пояс организации неизвестен'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Не указан'
  try {
    return new Intl.DateTimeFormat('ru', {
      timeZone,
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date)
  } catch {
    return 'Не указан'
  }
}

export function billingFailure(error: unknown): string {
  if (!isApiError(error)) return 'Нет соединения с сервером'
  if (error.detail === 'Billing is not set up for this organization') return 'Оплата для организации ещё не настроена.'
  if (error.detail === 'Only open invoices can be paid') return 'Оплатить можно только неоплаченный счёт.'
  if (error.detail === 'Stripe is not configured') return 'Stripe сейчас не настроен.'
  return error.detail || 'Запрос не выполнен'
}
