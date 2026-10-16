import type { BookingStatus, BookingsReport, DayRevenue, RevenueReport, ServiceRevenue } from '@/api/types.ts'
import { addDays } from '@/features/booking/time.ts'

/** Same cutoff as `GET /analytics/bookings`: the day difference must stay under 366. */
const maxRangeDays = 366

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/
const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/

export function isYearMonth(value: string): boolean {
  return monthPattern.test(value)
}

export function monthOfDay(day: string): string | null {
  const month = day.slice(0, 7)
  return day.startsWith(`${month}-`) && isYearMonth(month) ? month : null
}

/** First and last calendar day of `YYYY-MM`. */
export function monthSpan(month: string): { from: string; to: string } | null {
  if (!isYearMonth(month)) return null
  const [yearText, monthText] = month.split('-')
  const year = Number(yearText)
  const mon = Number(monthText)
  const next = mon === 12 ? `${year + 1}-01-01` : `${year}-${String(mon + 1).padStart(2, '0')}-01`
  return { from: `${month}-01`, to: addDays(next, -1) }
}

function utcDay(day: string): number | null {
  const match = dayPattern.exec(day)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const date = Number(match[3])
  const utc = Date.UTC(year, month - 1, date)
  const check = new Date(utc)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) {
    return null
  }
  return utc
}

/** Why this range must not be requested. `null` means the API may receive it. */
export function bookingPeriodError(from: string, to: string): string | null {
  const start = utcDay(from)
  const end = utcDay(to)
  if (start === null || end === null) return 'Укажите даты периода.'
  const days = Math.round((end - start) / 86_400_000)
  if (days < 0) return 'Дата начала позже даты конца.'
  if (days >= maxRangeDays) return 'Период длиннее 366 дней.'
  return null
}

export function formatReportDay(day: string): string {
  const instant = utcDay(day)
  if (instant === null) return day
  try {
    return new Intl.DateTimeFormat('ru', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(instant))
  } catch {
    return day
  }
}

function isMoney(value: unknown): value is string | number {
  if (typeof value === 'number') return Number.isFinite(value)
  return typeof value === 'string' && value.trim() !== ''
}

function moneyIsZero(amount: string | number): boolean {
  return /^[+-]?(?:0+\.?0*|0*\.0+)$/.test(String(amount).trim())
}

function isServiceRow(value: unknown): value is ServiceRevenue {
  if (typeof value !== 'object' || value === null) return false
  const row = value as ServiceRevenue
  return (
    typeof row.service_id === 'string' &&
    typeof row.service_name === 'string' &&
    typeof row.bookings === 'number' &&
    Number.isFinite(row.bookings) &&
    isMoney(row.revenue)
  )
}

function isDayRow(value: unknown): value is DayRevenue {
  if (typeof value !== 'object' || value === null) return false
  const row = value as DayRevenue
  return (
    typeof row.date === 'string' &&
    typeof row.bookings === 'number' &&
    Number.isFinite(row.bookings) &&
    isMoney(row.revenue)
  )
}

export type RevenueView = {
  total: string
  currency: string | null
  services: ServiceRevenue[]
  days: DayRevenue[]
  empty: boolean
}

export function readRevenue(report: RevenueReport): RevenueView | null {
  if (!isMoney(report.total_revenue)) return null
  if (!Array.isArray(report.breakdown_by_service) || !report.breakdown_by_service.every(isServiceRow)) return null
  if (!Array.isArray(report.breakdown_by_day) || !report.breakdown_by_day.every(isDayRow)) return null
  const currency = typeof report.currency === 'string' ? report.currency.trim() : ''
  return {
    total: String(report.total_revenue).trim(),
    currency: currency || null,
    services: report.breakdown_by_service,
    days: report.breakdown_by_day,
    empty:
      moneyIsZero(report.total_revenue) &&
      report.breakdown_by_service.length === 0 &&
      report.breakdown_by_day.length === 0,
  }
}

const statusFields = [
  ['held', 'held_bookings'],
  ['confirmed', 'confirmed_bookings'],
  ['completed', 'completed_bookings'],
  ['cancelled', 'cancelled_bookings'],
  ['no_show', 'no_show_bookings'],
  ['expired', 'expired_bookings'],
] as const satisfies readonly (readonly [BookingStatus, keyof BookingsReport])[]

export type StatusCount = {
  code: BookingStatus
  value: number
}

export type BookingsView = {
  total: number
  counts: StatusCount[]
  empty: boolean
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function readBookings(report: BookingsReport): BookingsView | null {
  if (!isCount(report.total_bookings)) return null
  const counts: StatusCount[] = []
  for (const [code, field] of statusFields) {
    const value = report[field]
    if (!isCount(value)) return null
    counts.push({ code, value })
  }
  return {
    total: report.total_bookings,
    counts,
    empty: report.total_bookings === 0 && counts.every((count) => count.value === 0),
  }
}
