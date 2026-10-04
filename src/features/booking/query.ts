import type { PaymentType } from '@/api/types.ts'

export type BookQuery = {
  org: string
  service: string
  personnel: string
  customer: string
  booking: string
}

export type IntentType = 'payment_intent' | 'setup_intent'

export type StripeReturn = {
  ok: boolean
  bookingId: string
  clientSecret: string
  intentType: IntentType | null
}

const bookKeys = ['org', 'service', 'personnel', 'customer', 'booking'] as const

const stripeKeys = [
  'payment_intent',
  'payment_intent_client_secret',
  'setup_intent',
  'setup_intent_client_secret',
  'redirect_status',
] as const

export function readBookQuery(params: URLSearchParams): BookQuery {
  return {
    org: params.get('org')?.trim() ?? '',
    service: params.get('service')?.trim() ?? '',
    personnel: params.get('personnel')?.trim() ?? '',
    customer: params.get('customer')?.trim() ?? '',
    booking: params.get('booking')?.trim() ?? '',
  }
}

export function readIntentType(value: string | null | undefined): IntentType | null {
  const text = value?.trim()
  if (text === 'payment_intent' || text === 'setup_intent') return text
  return null
}

/** Stripe appends these after a redirect. Absent when the card form never left the page. */
export function readStripeReturn(params: URLSearchParams): StripeReturn | null {
  const status = params.get('redirect_status')
  if (!status) return null
  const paymentSecret = params.get('payment_intent_client_secret')?.trim() ?? ''
  const setupSecret = params.get('setup_intent_client_secret')?.trim() ?? ''
  return {
    ok: status === 'succeeded' || status === 'processing',
    bookingId: params.get('booking')?.trim() ?? '',
    clientSecret: paymentSecret || setupSecret,
    intentType: paymentSecret ? 'payment_intent' : setupSecret ? 'setup_intent' : null,
  }
}

export function withoutStripeParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params)
  for (const key of stripeKeys) next.delete(key)
  return next
}

export function bookingReturnUrl(params: URLSearchParams, bookingId: string): string {
  const next = new URLSearchParams()
  for (const key of bookKeys) {
    if (key === 'booking') continue
    const value = params.get(key)?.trim()
    if (value) next.set(key, value)
  }
  next.set('booking', bookingId)
  return `${window.location.origin}/book?${next.toString()}`
}

/** Exact phone when the text looks like a number. Otherwise a name or email search. */
export function customerSearch(raw: string): { phone?: string; q?: string } | null {
  const text = raw.trim()
  if (text === '') return null
  const digits = text.replace(/\D/g, '')
  if (digits.length >= 6 && !/[A-Za-zА-Яа-яЁё]/.test(text)) return { phone: text }
  return { q: text }
}

export function isPaymentType(value: string): value is PaymentType {
  return value === 'none' || value === 'pay_now' || value === 'pay_later' || value === 'cash'
}
