import type { Booking, PaymentType, Personnel, Role, Service, Slot } from '@/api/types.ts'
import { can } from '@/auth/roles.ts'
import type { IntentType } from '@/features/booking/query.ts'
import { isPaymentType } from '@/features/booking/query.ts'
import { salonDay } from '@/features/booking/time.ts'

export type BookStep = 'customer' | 'path' | 'master' | 'service' | 'day' | 'slot' | 'pay'

/** `service`: услуга, затем мастер. `master`: мастер, затем его услуга. */
export type BookOrder = 'service' | 'master'

export type Wizard = {
  step: BookStep
  order: BookOrder
  notice: string | null
  customerId: string | null
  serviceId: string | null
  personnelId: string | null
  day: string | null
  slot: Slot | null
  paymentType: PaymentType | null
  pending: boolean
}

export type CardScreenState = {
  kind: 'card'
  wizard: Wizard
  booking: Booking
  clientSecret: string
  intentType: IntentType
  notice: string | null
}

export type Screen =
  | { kind: 'wizard'; wizard: Wizard }
  | CardScreenState
  | { kind: 'done'; booking: Booking; intentType: IntentType | null }

export const stepTitle: Record<BookStep, string> = {
  customer: 'Клиент',
  path: 'С чего начать',
  master: 'Мастер',
  service: 'Услуга',
  day: 'День',
  slot: 'Время',
  pay: 'Оплата',
}

export type StartInput = {
  customerId: string | null
  serviceId: string | null
  personnelId: string | null
  notice: string | null
}

/**
 * The booking wizard's steps for one role. A master books only for themself (no master
 * step); staff and admins pick the client first; a customer is the client.
 */
export class BookingFlow {
  private readonly ownMaster: boolean
  private readonly picksClient: boolean
  private readonly ownPersonnelId: string | null

  constructor(role: Role, ownPersonnelId: string | null) {
    this.ownMaster = can(role, 'actForOwnMasterOnly')
    this.picksClient = can(role, 'chooseClient')
    this.ownPersonnelId = ownPersonnelId
  }

  get choosesMaster(): boolean {
    return !this.ownMaster
  }

  start(input: StartInput): Wizard {
    const order: BookOrder = this.ownMaster || (input.personnelId && !input.serviceId) ? 'master' : 'service'
    const step = this.picksClient && !input.customerId ? 'customer' : this.stepAfterClient(input)
    return {
      ...input,
      step,
      order,
      day: null,
      slot: null,
      paymentType: null,
      pending: false,
    }
  }

  previous(step: BookStep, order: BookOrder): BookStep | null {
    if (step === 'pay') return 'slot'
    if (step === 'slot') return 'day'
    if (step === 'day') return order === 'service' && !this.ownMaster ? 'master' : 'service'
    if (step === 'master') return order === 'service' ? 'service' : this.entryStep()
    if (step === 'service') return order === 'master' && !this.ownMaster ? 'master' : this.entryStep()
    if (step === 'path' && this.picksClient) return 'customer'
    return null
  }

  pickClient(wizard: Wizard, customerId: string): Wizard {
    return { ...wizard, customerId, step: this.stepAfterClient(wizard), notice: null }
  }

  startWithService(wizard: Wizard): Wizard {
    const personnelId = this.ownMaster ? wizard.personnelId : null
    return { ...wizard, order: 'service', serviceId: null, personnelId, slot: null, step: 'service', notice: null }
  }

  startWithMaster(wizard: Wizard): Wizard {
    return { ...wizard, order: 'master', serviceId: null, personnelId: null, slot: null, step: 'master', notice: null }
  }

  pickMaster(wizard: Wizard, person: Personnel): Wizard {
    const step = wizard.order === 'service' && wizard.serviceId ? 'day' : 'service'
    return { ...wizard, personnelId: person.id, slot: null, step, notice: null }
  }

  pickService(wizard: Wizard, service: Service): Wizard {
    const step = this.ownMaster || (wizard.order === 'master' && wizard.personnelId) ? 'day' : 'master'
    const personnelId = this.ownMaster
      ? (this.ownPersonnelId ?? wizard.personnelId)
      : wizard.order === 'service' ? null : wizard.personnelId
    return { ...wizard, serviceId: service.id, personnelId, slot: null, step, notice: null }
  }

  pickDay(wizard: Wizard, day: string): Wizard {
    return { ...wizard, day, slot: null, step: 'slot', notice: null }
  }

  pickSlot(wizard: Wizard, slot: Slot): Wizard {
    return { ...wizard, slot, personnelId: slot.personnel_id, step: 'pay', notice: null }
  }

  pickPayment(wizard: Wizard, paymentType: PaymentType): Wizard {
    return { ...wizard, paymentType, notice: null }
  }

  /** Back to an earlier step from the summary line; the chosen time is dropped. */
  reopen(wizard: Wizard, step: BookStep): Wizard {
    return { ...wizard, step, slot: null, notice: null }
  }

  back(wizard: Wizard, step: BookStep): Wizard {
    return { ...wizard, step, notice: null }
  }

  private entryStep(): BookStep {
    return this.ownMaster ? 'customer' : 'path'
  }

  /** The first step not answered by the address (or by the role). */
  private stepAfterClient(choice: { serviceId: string | null; personnelId: string | null }): BookStep {
    if (choice.serviceId && choice.personnelId) return 'day'
    if (choice.serviceId) return 'master'
    if (choice.personnelId || this.ownMaster) return 'service'
    return 'path'
  }
}

/** Back from the card form: choose another time for the same booking choices. */
export function wizardForOtherTime(wizard: Wizard): Wizard {
  return { ...wizard, step: wizard.day ? 'slot' : 'day', slot: null, notice: null, pending: false }
}

/** After Stripe sent the client back with a declined card: the wizard at the time step. */
export function wizardFromBooking(booking: Booking, timeZone: string | undefined): Wizard {
  const day = timeZone ? salonDay(timeZone, new Date(booking.start)) : null
  return {
    step: day ? 'slot' : 'day',
    order: 'service',
    notice: null,
    customerId: booking.customer_id,
    serviceId: booking.service_id,
    personnelId: booking.personnel_id,
    day,
    slot: null,
    paymentType: isPaymentType(booking.payment_type) ? booking.payment_type : null,
    pending: false,
  }
}
