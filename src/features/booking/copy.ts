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
    title: 'Сценарий А: Оплата комиссии онлайн (услуга на месте)',
    text: 'Эквайер холдирует только комиссию платформы. При подтверждении администратором — комиссия списывается. Услуга оплачивается на месте в салоне (терминал, наличные, ЕРИП). При отклонении — холд отменяется моментально.',
  },
  {
    type: 'prepaid',
    title: 'Сценарий Б: Полная онлайн-оплата со сплитом',
    text: 'Эквайер холдирует всю сумму (услуга + комиссия). При подтверждении администратором банк автоматически расщепляет платеж: 100% стоимости поступает салону, а комиссия платформе. При отклонении — холд отменяется моментально.',
  },
] as const satisfies readonly { type: PaymentType; title: string; text: string }[]

/** The card is saved/held now. The only charge/capture happens when an admin confirms. */
export function cardChargeLine(paymentType: PaymentType): string {
  if (paymentType === 'prepaid') {
    return 'Сейчас на карте холдируется полная сумма (услуга + комиссия). При подтверждении администратором происходит списание со сплитованием. При отклонении холд отменяется моментально.'
  }
  return 'Сейчас на карте холдируется только комиссия платформы. При подтверждении администратором комиссия списывается, а услуга оплачивается на месте. При отклонении холд отменяется моментально.'
}

export function whatHappensNext(paymentType: PaymentType): string {
  const charge =
    paymentType === 'prepaid'
      ? 'с карты списывается полная сумма со сплитованием (100% стоимости услуги салону, комиссия платформе)'
      : 'с карты списывается только комиссия платформы, а услугу вы оплачиваете на месте в салоне'
  return `Запись ждёт подтверждения администратора. При подтверждении ${charge}. При отклонении записи администратором холд отменяется моментально, и средства снова доступны на карте.`
}

