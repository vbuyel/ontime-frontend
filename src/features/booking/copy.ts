import type { PaymentType } from '@/api/types.ts'
import type { IntentType } from '@/features/booking/query.ts'

export const missingStripeKey =
  'Для оплаты картой в файле .env не задан ключ VITE_STRIPE_PUBLISHABLE_KEY.'

export const salonClosed = 'Салон сейчас не принимает запись или онлайн-оплату.'

/** The running API sends this English detail with 409 when Connect is off. The spec lists that case as 402. */
export const paymentsClosedDetail = 'This business does not accept online payments yet'

export const slotTakenDetail = 'Time slot is unavailable'

export const slotTaken = 'Это время уже занято. Выберите другое.'

export const cardDeclined = 'Карта отклонена. Запись не подтверждена.'

export const paymentOptions = [
  {
    type: 'none',
    title: 'Предоплата после подтверждения',
    text: 'Салон подтверждает услугу, затем списывается предоплата. Сумму пришлёт салон, здесь она не пересчитывается. Если до визита больше пяти часов, предоплата спишется за пять часов; если пять часов и меньше — сразу. Если вы записались за 17 часов до начала или раньше и салон не подтвердит бронь в течение 12 часов, запись отменится.',
  },
  {
    type: 'pay_now',
    title: 'Оплатить сейчас',
    text: 'Один платёж: услуга и сбор. Сначала сбор, а потом отдельно услуга — нельзя.',
  },
  {
    type: 'pay_later',
    title: 'Карта сейчас, услуга на месте',
    text: 'С карты только сбор. Если до визита больше пяти часов, сейчас ничего не списывается: сбор спишется за пять часов, и если средств нет — визит отменится. Если пять часов и меньше, сразу списывается только сбор, и если средств нет — запись не создаётся.',
  },
  {
    type: 'cash',
    title: 'Наличные',
    text: 'Услуга в кассе. С карты только сбор, по тому же правилу пяти часов.',
  },
] as const satisfies readonly { type: PaymentType; title: string; text: string }[]

/** What the returned secret will do. The client does not decide the five-hour split. */
export function cardChargeLine(paymentType: PaymentType, intentType: IntentType): string {
  if (paymentType === 'pay_now') return 'С карты один раз спишутся услуга и сбор.'
  if (intentType === 'setup_intent') {
    return 'Сейчас с карты ничего не списывается. Карта сохранится, сбор спишется за пять часов до визита.'
  }
  return 'С карты спишется только сбор. Услуга отдельно с этой карты не списывается.'
}

export function whatHappensNext(paymentType: PaymentType, intentType: IntentType | null): string {
  if (paymentType === 'none') {
    return 'Салон подтверждает услугу, затем списывается предоплата. Если до визита больше пяти часов — за пять часов, если пять часов и меньше — сразу. Если вы записались за 17 часов до начала или раньше и салон не подтвердит бронь в течение 12 часов, запись отменится.'
  }
  if (paymentType === 'pay_now') {
    return 'С карты один раз списываются услуга и сбор. Когда оплата пройдёт, запись подтвердится.'
  }
  const venue = paymentType === 'cash' ? 'Услуга оплачивается в кассе.' : 'Услуга оплачивается на месте.'
  if (intentType === 'setup_intent') {
    return `${venue} Карта сохранена, сейчас с неё ничего не списывается. Сбор спишется за пять часов до визита. Если средств не будет, визит отменится.`
  }
  if (intentType === 'payment_intent') {
    return `${venue} С карты списан только сбор, без отдельной оплаты услуги.`
  }
  return 'Запись ждёт подтверждения.'
}
