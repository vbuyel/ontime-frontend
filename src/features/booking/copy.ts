import type { PaymentType } from '@/api/types.ts'

export const missingStripeKey =
  'Для оплаты картой в файле .env не задан ключ VITE_STRIPE_PUBLISHABLE_KEY.'

export const salonClosed = 'Организация сейчас не принимает запись или онлайн-оплату.'

/** The running API sends this English detail with 409 when Connect is off. The spec lists that case as 402. */
export const paymentsClosedDetail = 'This business does not accept online payments yet'

export const slotTakenDetail = 'Time slot is unavailable'

export const slotTaken = 'Это время уже занято. Выберите другое.'

export const cardDeclined = 'Карта отклонена. Запись не подтверждена.'

/** Short labels for the pay step; longer hold/split rules live in `detail`. */
export const paymentOptions = [
  {
    type: 'on_site',
    title: 'Комиссия онлайн',
    subtitle: 'Услугу оплатите в организации',
    detail:
      'На карте холдируется только комиссия платформы. ' +
      'После подтверждения администратором комиссия списывается; ' +
      'услугу вы оплачиваете в организации (терминал, наличные, ЕРИП). ' +
      'При отклонении холд снимается сразу.',
  },
  {
    type: 'prepaid',
    title: 'Полная оплата онлайн',
    subtitle: 'Услуга и комиссия одной суммой',
    detail:
      'На карте холдируется вся сумма. ' +
      'После подтверждения администратором платёж расщепляется: ' +
      'стоимость услуги — организации, комиссия — платформе. ' +
      'При отклонении холд снимается сразу.',
  },
] as const satisfies readonly { type: PaymentType; title: string; subtitle: string; detail: string }[]

export const paymentDisclaimer =
  'Суммы считает организация. Срок подтверждения записи тоже считает она.'

/** The card is saved/held now. The only charge/capture happens when an admin confirms. */
export function cardChargeLine(paymentType: PaymentType): string {
  if (paymentType === 'prepaid') {
    return 'Холд на полную сумму. Списание со сплитом — после подтверждения администратором.'
  }
  return 'Холд только на комиссию. Услугу оплатите в организации после подтверждения.'
}

export function whatHappensNext(paymentType: PaymentType): string {
  const charge =
    paymentType === 'prepaid'
      ? 'с карты списывается полная сумма со сплитом (услуга — организации, комиссия — платформе)'
      : 'с карты списывается только комиссия, а услугу вы оплачиваете в организации'
  return `Запись ждёт подтверждения администратора. При подтверждении ${charge}. При отклонении холд снимается сразу.`
}
