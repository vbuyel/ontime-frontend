import { loadStripe, type Stripe } from '@stripe/stripe-js'

export function stripePublishableKey(): string {
  const value = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY
  return typeof value === 'string' ? value.trim() : ''
}

let stripePromise: Promise<Stripe | null> | null = null

export function getStripe(): Promise<Stripe | null> | null {
  const key = stripePublishableKey()
  if (!key) return null
  stripePromise ??= loadStripe(key)
  return stripePromise
}
