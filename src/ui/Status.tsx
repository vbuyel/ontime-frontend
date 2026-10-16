import type { ReactNode } from 'react'

export type StatusTone = 'success' | 'pending' | 'error'

export const bookingStatuses = {
  held: { tone: 'pending', label: 'Ожидает подтверждения' },
  confirmed: { tone: 'success', label: 'Подтверждён' },
  completed: { tone: 'success', label: 'Завершён' },
  cancelled: { tone: 'error', label: 'Отменён' },
  no_show: { tone: 'error', label: 'Не пришёл' },
  expired: { tone: 'error', label: 'Истёк' },
} as const satisfies Record<string, { tone: StatusTone; label: string }>

type BookingCode = keyof typeof bookingStatuses

export function Status({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return <span className={`status status--${tone}`}>{children}</span>
}

export function BookingStatus({ code }: { code: BookingCode }) {
  const status = bookingStatuses[code]
  return <Status tone={status.tone}>{status.label}</Status>
}
