import type { Dispatch, SetStateAction } from 'react'
import { copy } from '@/features/landing/copy.ts'

export type DemoState = {
  sv: number | null
  m: number | null
  d: number
  tm: string | null
  nm: string
  em: string
  sent: boolean
  conf: boolean
}

export type SetDemo = Dispatch<SetStateAction<DemoState>>

/** What every step of the demo needs: the answers so far and how to change them or move on. */
export type StepProps = {
  S: DemoState
  setS: SetDemo
  goPanel: (index: number) => void
}

export const initial: DemoState = {
  sv: null,
  m: null,
  d: 0,
  tm: null,
  nm: '',
  em: '',
  sent: false,
  conf: false,
}

export const prices = [75, 180, 60]
export const mins = [40, 90, 30]
export const times = ['10:00', '11:30', '14:00', '16:30']
export const slotMeta = [
  [0.35, 0.9],
  [0.6, 1.2],
  [0.8, 1],
  [0.2, 0.7],
] as const

export const CHOICES = [1, 2, 3]

export function serviceName(n: number): string {
  return copy[`sv${n}` as 'sv1']
}

export function masterName(n: number): string {
  return copy[`m${n}` as 'm1']
}

export function days(): string[] {
  return [...Array(5)].map((_, i) => {
    const d = new Date(2026, 9, 8 + i)
    return d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric' })
  })
}

/** Service, master and time are chosen: the request can be sent. */
export function isComplete(S: DemoState): boolean {
  return Boolean(S.sv && S.m && S.tm)
}

export function stepDisabled(S: DemoState, index: number): boolean {
  if (index === 1) return !S.sv
  if (index === 2) return !isComplete(S)
  if (index === 3) return !S.sent
  return false
}
