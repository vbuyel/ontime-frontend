import type { ScheduleException, Weekday, WorkingHours } from '@/api/types.ts'
import { addDays, salonDay } from '@/features/booking/time.ts'

const dayPattern = /^(\d{4})-(\d{2})-(\d{2})$/

export function isCalendarDay(value: string): boolean {
  return dayPattern.test(value)
}

/** Weekday 0 is Monday, matching working hours. */
export function mondayWeekday(day: string): Weekday | null {
  const match = dayPattern.exec(day)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const date = Number(match[3])
  const sundayBased = new Date(Date.UTC(year, month - 1, date)).getUTCDay()
  return ((sundayBased + 6) % 7) as Weekday
}

const wallClockParts: Intl.DateTimeFormatOptions = {
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
}

/** The wall-clock time at `instant` in the zone, read as if it were UTC. */
function wallClockAsUtc(instant: Date, timeZone: string): number | null {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, ...wallClockParts }).formatToParts(instant)
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value
  const fields = ['year', 'month', 'day', 'hour', 'minute', 'second'] as const
  const [year, month, day, hour, minute, second] = fields.map(read)
  if (!year || !month || !day || hour === undefined || !minute || !second) return null
  const hours = hour === '24' ? 0 : Number(hour)
  return Date.UTC(Number(year), Number(month) - 1, Number(day), hours, Number(minute), Number(second))
}

function zoneOffsetMs(instant: Date, timeZone: string): number | null {
  try {
    const asUtc = wallClockAsUtc(instant, timeZone)
    return asUtc === null ? null : asUtc - instant.getTime()
  } catch {
    return null
  }
}

/** Midnight at the start of `day` in the organization timezone. */
function zonedMidnight(day: string, timeZone: string): Date | null {
  const match = dayPattern.exec(day)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const date = Number(match[3])
  const guess = Date.UTC(year, month - 1, date, 0, 0, 0)
  const first = zoneOffsetMs(new Date(guess), timeZone)
  if (first === null) return null
  let instant = new Date(guess - first)
  const second = zoneOffsetMs(instant, timeZone)
  if (second === null) return null
  if (second !== first) instant = new Date(guess - second)
  if (salonDay(timeZone, instant) === day) return instant
  for (let minutes = 15; minutes <= 180; minutes += 15) {
    const next = new Date(instant.getTime() + minutes * 60_000)
    if (salonDay(timeZone, next) === day) return next
  }
  return null
}

/** Inclusive `from` and exclusive `to` for bookings that start on this calendar day. */
export function dayBounds(day: string, timeZone: string): { from: string; to: string } | null {
  const start = zonedMidnight(day, timeZone)
  const end = zonedMidnight(addDays(day, 1), timeZone)
  if (!start || !end || end.getTime() <= start.getTime()) return null
  return { from: start.toISOString(), to: end.toISOString() }
}

function clock(value: string | null | undefined): string | null {
  const text = value?.trim() ?? ''
  if (text === '') return null
  const match = /^(\d{2}):(\d{2})/.exec(text)
  return match ? `${match[1]}:${match[2]}` : text
}

export function formatShift(start: string | null | undefined, end: string | null | undefined): string | null {
  const left = clock(start)
  const right = clock(end)
  if (!left || !right) return null
  return `${left}–${right}`
}

function shiftsFor(rows: readonly { work_start: string | null; work_end: string | null }[]): string[] {
  return rows
    .map((row) => formatShift(row.work_start, row.work_end))
    .filter((shift): shift is string => shift !== null)
    .sort()
}

export function weeklyHoursText(hours: readonly WorkingHours[], day: string): string {
  const weekday = mondayWeekday(day)
  if (weekday === null) return 'Выходной'
  const shifts = shiftsFor(hours.filter((row) => row.weekday === weekday))
  return shifts.length > 0 ? shifts.join(', ') : 'Выходной'
}

export function exceptionText(exceptions: readonly ScheduleException[], day: string): string {
  const rows = exceptions.filter((row) => row.day === day)
  if (rows.length === 0) return 'Нет'
  if (rows.some((row) => row.unavailable)) return 'Выходной'
  const shifts = shiftsFor(rows)
  return shifts.length > 0 ? shifts.join(', ') : 'Часы не указаны'
}
