import type { PaymentType } from '@/api/types.ts'

export const missingStripeKey =
  'Для оплаты картой в файле .env не задан ключ VITE_STRIPE_PUBLISHABLE_KEY.'

export const salonClosed = 'Организация сейчас не принимает запись или онлайн-оплату.'

/** The running API sends this English detail with 409 when Connect is off. The spec lists that case as 402. */
export const paymentsClosedDetail = 'This business does not accept online payments yet'

export const slotTakenDetail = 'Time slot is unavailable'

export const slotTaken = 'Это время уже занято. Выберите другое.'

export const cardDeclined = 'Карта отклонена. Запись не подтверждена.'

export const paymentOptions = [
  {
    type: 'on_site',
    title: 'На месте',
    text: 'Услуга оплачивается в организации. Карта сейчас только сохранится. Когда администратор подтвердит запись, с карты один раз спишется комиссия. Нет средств — запись отменится.',
  },
  {
    type: 'prepaid',
    title: 'Заранее',
    text: 'Карта сейчас только сохранится. Когда администратор подтвердит запись, с карты один раз спишутся услуга и комиссия. Нет средств — запись отменится.',
  },
] as const satisfies readonly { type: PaymentType; title: string; text: string }[]

/** The card is saved now. The only charge happens when an admin confirms. */
export function cardChargeLine(paymentType: PaymentType): string {
  const charge = paymentType === 'prepaid' ? 'услуга и комиссия' : 'только комиссия'
  return `Сейчас с карты ничего не списывается. Карта сохранится. Когда администратор подтвердит запись, один раз спишется ${charge}.`
}

export function whatHappensNext(paymentType: PaymentType): string {
  const charge =
    paymentType === 'prepaid'
      ? 'с карты один раз спишутся услуга и комиссия'
      : 'услуга оплачивается в организации, а с карты один раз спишется комиссия'
  return `Запись ждёт администратора. Когда он подтвердит, ${charge}. Нет средств — запись отменится. Если срок подтверждения выйдет раньше, запись тоже отменится.`
}
