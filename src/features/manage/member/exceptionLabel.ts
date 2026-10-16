import type { ScheduleException } from '@/api/types.ts'
import { formatShift } from '@/features/work/day.ts'

export function exceptionLabel(row: ScheduleException): string {
  if (row.unavailable) return 'Выходной'
  return formatShift(row.work_start, row.work_end) ?? 'Часы не указаны'
}
