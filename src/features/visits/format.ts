import type { BookingStatus, CancelledBy, Customer, PaymentType } from '@/api/types.ts'

const paymentLabels = {
  pay_now: 'Сразу услуга и предоплата',
  pay_later: 'Услуга на месте',
  cash: 'Наличные',
  none: 'Предоплата после подтверждения',
} as const satisfies Record<PaymentType, string>

const cancelledByLabels = {
  customer: 'Клиент',
  business: 'Салон',
  system: 'Система',
} as const satisfies Record<CancelledBy, string>

const bookingStatusCodes = [
  'held',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
  'expired',
] as const satisfies readonly BookingStatus[]

export function isBookingStatus(value: string): value is BookingStatus {
  return (bookingStatusCodes as readonly string[]).includes(value)
}

export function paymentLabel(type: string): string {
  if (type in paymentLabels) return paymentLabels[type as PaymentType]
  return 'Неизвестный тип оплаты'
}

/** Booking snapshot first, then the service catalogue currency. Never a fixed code. */
export function visitCurrency(
  bookingCurrency: string | null | undefined,
  serviceCurrency: string | null | undefined,
): string | null {
  const own = bookingCurrency?.trim()
  if (own) return own
  const fromService = serviceCurrency?.trim()
  return fromService || null
}

export function cancelledByLabel(value: string | null): string {
  if (value && value in cancelledByLabels) return cancelledByLabels[value as CancelledBy]
  return 'Не указано'
}

function moneyText(amount: string | null): string | null {
  if (amount == null) return null
  const text = String(amount).trim()
  return text === '' ? null : text
}

/** Amount text as returned. No exchange conversion and no rounding. */
export function formatMoney(amount: string | null, currency: string | null): string {
  const text = moneyText(amount)
  if (!text) return '—'
  return currency ? `${text} ${currency}` : text
}

/** Service price and platform fee, each as returned: `45.50 BYN + 2.60 BYN`. */
export function formatAmountWithFee(
  serviceAmount: string | null,
  feeAmount: string | null,
  currency: string | null,
): string {
  const service = moneyText(serviceAmount)
  const fee = moneyText(feeAmount)
  const withCurrency = (value: string) => (currency ? `${value} ${currency}` : value)
  if (service && fee) return `${withCurrency(service)} + ${withCurrency(fee)}`
  if (service) return withCurrency(service)
  if (fee) return withCurrency(fee)
  return '—'
}

export const prepaymentNote =
  'Если до визита больше пяти часов — за пять часов, если меньше — сразу. Если запись не подтвердится в течение 12 часов, услуга отменится.'

export function customerName(customer: Customer): string {
  const name = `${customer.first_name} ${customer.last_name}`.trim()
  return name === '' ? 'Клиент' : name
}

function parseInstant(iso: string): Date | null {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

function calendarDay(date: Date, timeZone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date)
    const year = parts.find((part) => part.type === 'year')?.value
    const month = parts.find((part) => part.type === 'month')?.value
    const day = parts.find((part) => part.type === 'day')?.value
    if (!year || !month || !day) return null
    return `${year}-${month}-${day}`
  } catch {
    return null
  }
}

function formatClock(date: Date, timeZone: string): string | null {
  try {
    return new Intl.DateTimeFormat('ru', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date)
  } catch {
    return null
  }
}

/** Date and time in the salon timezone. */
export function formatVisitMoment(iso: string, timeZone: string): string | null {
  const date = parseInstant(iso)
  if (!date) return null
  try {
    const day = new Intl.DateTimeFormat('ru', {
      timeZone,
      day: 'numeric',
      month: 'long',
    }).format(date)
    const time = formatClock(date, timeZone)
    if (!time) return null
    return `${day}, ${time}`
  } catch {
    return null
  }
}

/** Start–end in the salon timezone. Same calendar day keeps a single date. */
export function formatVisitInterval(start: string, end: string, timeZone: string): string | null {
  const startDate = parseInstant(start)
  const endDate = parseInstant(end)
  if (!startDate || !endDate) return null
  const startDay = calendarDay(startDate, timeZone)
  const endDay = calendarDay(endDate, timeZone)
  const startMoment = formatVisitMoment(start, timeZone)
  const endMoment = formatVisitMoment(end, timeZone)
  if (!startDay || !endDay || !startMoment || !endMoment) return null
  if (startDay === endDay) {
    const endClock = formatClock(endDate, timeZone)
    if (!endClock) return null
    return `${startMoment}–${endClock}`
  }
  return `${startMoment} – ${endMoment}`
}
