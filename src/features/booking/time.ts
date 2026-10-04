/** Calendar dates are `YYYY-MM-DD`. Weekday math uses the date itself, not a timezone. */

export function addDays(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, date + count))
  const y = utc.getUTCFullYear()
  const m = String(utc.getUTCMonth() + 1).padStart(2, '0')
  const d = String(utc.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Monday of the week that contains `day`. Weekday 0 in the product is Monday. */
export function mondayOf(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay()
  const fromMonday = weekday === 0 ? 6 : weekday - 1
  return addDays(day, -fromMonday)
}

export function salonDay(timeZone: string, instant: Date): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(instant)
    const year = parts.find((part) => part.type === 'year')?.value
    const month = parts.find((part) => part.type === 'month')?.value
    const day = parts.find((part) => part.type === 'day')?.value
    if (!year || !month || !day) return null
    return `${year}-${month}-${day}`
  } catch {
    return null
  }
}

export function formatDayLabel(day: string): string | null {
  const [year, month, date] = day.split('-').map(Number)
  if (!year || !month || !date) return null
  const utc = new Date(Date.UTC(year, month - 1, date, 12))
  try {
    return new Intl.DateTimeFormat('ru', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(utc)
  } catch {
    return null
  }
}

export function formatClock(iso: string, timeZone: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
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

export function formatRemaining(until: string, now: number): string | null {
  const end = Date.parse(until)
  if (Number.isNaN(end)) return null
  const total = Math.max(0, Math.floor((end - now) / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
