import { Elements } from '@stripe/react-stripe-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { listSlots } from '@/api/availability.ts'
import { createBooking, getBooking } from '@/api/bookings.ts'
import { getCustomer } from '@/api/customers.ts'
import { isApiError } from '@/api/http.ts'
import { getOrganization } from '@/api/organizations.ts'
import { getPersonnel, listPersonnel } from '@/api/personnel.ts'
import { getService } from '@/api/services.ts'
import type { Booking, PaymentType, Personnel, Role, Service, Slot } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { CardForm } from '@/features/booking/CardForm.tsx'
import {
  cardDeclined,
  missingStripeKey,
  paymentsClosedDetail,
  salonClosed,
  slotTaken,
  slotTakenDetail,
  whatHappensNext,
} from '@/features/booking/copy.ts'
import { HoldClock, MoneyFacts } from '@/features/booking/facts.tsx'
import {
  isPaymentType,
  readBookQuery,
  readIntentType,
  readStripeReturn,
  withoutStripeParams,
  type IntentType,
  type StripeReturn,
} from '@/features/booking/query.ts'
import { getStripe, stripePublishableKey } from '@/features/booking/stripe.ts'
import {
  CustomerStep,
  DayStep,
  MasterStep,
  PathStep,
  PayStep,
  ServiceStep,
  SlotStep,
  errorText,
} from '@/features/booking/steps.tsx'
import { formatClock, formatDayLabel, salonDay } from '@/features/booking/time.ts'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { formatVisitMoment, isBookingStatus, moscowTimeZone, visitCurrency } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus, Status } from '@/ui/Status.tsx'
import './booking.css'

type BookStep = 'customer' | 'path' | 'master' | 'service' | 'day' | 'slot' | 'pay'

/** `service`: услуга, затем мастер. `master`: мастер, затем его услуга. */
type BookOrder = 'service' | 'master'

type Wizard = {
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

type Screen =
  | { kind: 'wizard'; wizard: Wizard }
  | {
      kind: 'card'
      wizard: Wizard
      booking: Booking
      clientSecret: string
      intentType: IntentType
      notice: string | null
    }
  | { kind: 'done'; booking: Booking; intentType: IntentType | null }

const stepTitle: Record<BookStep, string> = {
  customer: 'Клиент',
  path: 'С чего начать',
  master: 'Мастер',
  service: 'Услуга',
  day: 'День',
  slot: 'Время',
  pay: 'Оплата',
}

const stripeAppearance = {
  theme: 'stripe' as const,
  variables: {
    colorPrimary: '#1a8f8a',
    colorBackground: '#ffffff',
    colorText: '#1a1f24',
    colorDanger: '#d9776f',
    fontFamily: "'Plus Jakarta Sans', 'Segoe UI', 'Helvetica Neue', sans-serif",
    borderRadius: '10px',
  },
}

function BookFrame({ children }: { children: ReactNode }) {
  return (
    <div className="book book-column">
      <h1>Запись</h1>
      {children}
    </div>
  )
}

function Failure({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <BookFrame>
      <ErrorMessage>{text}</ErrorMessage>
      <Button variant="normal" onClick={onRetry}>
        Повторить
      </Button>
    </BookFrame>
  )
}

function previousStep(step: BookStep, role: Role, order: BookOrder): BookStep | null {
  if (step === 'pay') return 'slot'
  if (step === 'slot') return 'day'
  if (step === 'day') return order === 'service' && role !== 'staff' ? 'master' : 'service'
  if (step === 'master') {
    if (order === 'service') return 'service'
    return role === 'staff' ? 'customer' : 'path'
  }
  if (step === 'service') {
    if (order === 'master' && role !== 'staff') return 'master'
    return role === 'staff' ? 'customer' : 'path'
  }
  if (step === 'path' && role !== 'customer') return 'customer'
  return null
}

function startingWizard(input: {
  role: Role
  customerId: string | null
  serviceId: string | null
  personnelId: string | null
  notice: string | null
}): Wizard {
  const staff = input.role === 'staff'
  const order: BookOrder = input.personnelId && !input.serviceId ? 'master' : 'service'
  let step: BookStep = 'path'
  if (!staff && input.role !== 'customer' && !input.customerId) step = 'customer'
  else if (staff && !input.customerId) step = 'customer'
  else if (input.serviceId && input.personnelId) step = 'day'
  else if (input.serviceId) step = 'master'
  else if (input.personnelId) step = 'service'
  else if (staff) step = 'service'
  return {
    step,
    order: staff ? 'master' : order,
    notice: input.notice,
    customerId: input.customerId,
    serviceId: input.serviceId,
    personnelId: input.personnelId,
    day: null,
    slot: null,
    paymentType: null,
    pending: false,
  }
}

function wizardFromBooking(booking: Booking, timeZone: string | undefined): Wizard {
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

function paymentFailure(error: unknown): { text: string; backToSlots: boolean } {
  if (!isApiError(error)) return { text: 'Нет соединения с сервером', backToSlots: false }
  if (error.status === 402 || (error.status === 409 && error.detail === paymentsClosedDetail)) {
    return { text: salonClosed, backToSlots: false }
  }
  if (error.status === 409) {
    const text = error.detail === slotTakenDetail ? slotTaken : error.detail || 'Запись не создана.'
    return { text, backToSlots: true }
  }
  return { text: error.detail || 'Запрос не выполнен', backToSlots: false }
}

function mastersOf(people: Personnel[] | undefined, serviceId: string | null): Personnel[] {
  if (!serviceId) return people ?? []
  return (people ?? []).filter((person) => (person.service_ids ?? []).includes(serviceId))
}

async function loadPersonnel(orgId: string, signal: AbortSignal): Promise<Personnel[]> {
  const items: Personnel[] = []
  let cursor: string | null = null
  let guard = 0
  do {
    const page = await listPersonnel({ organization_id: orgId, cursor, limit: 200 }, { auth: true, signal })
    items.push(...page.items)
    cursor = page.next_cursor
    guard += 1
  } while (cursor && guard < 20)
  return items
}

/** A new salon, service, master, or client in the address starts the wizard over. Stripe's return params do not. */
export function BookRoute() {
  const [params] = useSearchParams()
  const query = readBookQuery(params)
  const key = `${query.org}|${query.service}|${query.personnel}|${query.customer}`
  return <BookPage key={key} />
}

export function BookPage() {
  const auth = useAuth()
  const user = auth.user
  const role = user?.role
  const [params, setParams] = useSearchParams()
  const [query] = useState(() => readBookQuery(params))
  const [stripeReturn] = useState<StripeReturn | null>(() => readStripeReturn(params))
  const [screen, setScreen] = useState<Screen | null>(null)
  const [returnProblem, setReturnProblem] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const opened = useRef(false)

  const orgId = role === 'customer' ? query.org : (user?.organization_id ?? '')
  const orgMismatch = role !== 'customer' && query.org !== '' && query.org !== orgId

  const organization = useQuery({
    queryKey: ['organization', orgId],
    enabled: orgId !== '' && !orgMismatch,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getOrganization(orgId, { signal }),
  })

  const timeZone = organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null

  const requestedService = useQuery({
    queryKey: ['service', query.service],
    enabled: query.service !== '' && organization.isSuccess,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getService(query.service, { signal }),
  })

  const personnelToCheck = role === 'staff' ? (user?.personnel_id ?? '') : query.personnel
  const requestedPersonnel = useQuery({
    queryKey: ['personnel', personnelToCheck],
    enabled: personnelToCheck !== '' && organization.isSuccess && (role === 'staff' || query.personnel !== ''),
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getPersonnel(personnelToCheck, { signal }),
  })

  const requestedCustomer = useQuery({
    queryKey: ['customer', query.customer],
    enabled: role !== 'customer' && query.customer !== '' && organization.isSuccess,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getCustomer(query.customer, { auth: true, signal }),
  })

  const people = useQuery({
    queryKey: ['personnel', 'salon', orgId],
    enabled: organization.isSuccess,
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => loadPersonnel(orgId, signal),
  })

  const wizard = screen && screen.kind !== 'done' ? screen.wizard : null
  const selectedServiceId = screen?.kind === 'done' ? screen.booking.service_id : (wizard?.serviceId ?? '')

  const selectedService = useQuery({
    queryKey: ['service', selectedServiceId],
    enabled: selectedServiceId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => getService(selectedServiceId, { signal }),
  })

  const slots = useQuery({
    queryKey: ['availability', wizard?.serviceId ?? '', wizard?.day ?? ''],
    enabled: Boolean(wizard?.serviceId && wizard.day),
    retry: false,
    queryFn: ({ signal }) =>
      listSlots({ service_id: wizard?.serviceId ?? '', day: wizard?.day ?? '' }, { signal }),
  })

  const validService =
    requestedService.isSuccess && requestedService.data.active && requestedService.data.organization_id === orgId
      ? requestedService.data
      : null
  const validPersonnel =
    requestedPersonnel.isSuccess && requestedPersonnel.data.organization_id === orgId
      ? requestedPersonnel.data
      : null
  const staffPerson = role === 'staff' && validPersonnel?.id === user?.personnel_id ? validPersonnel : null
  const validCustomerId =
    role === 'customer' ? (user?.customer_id ?? null) : requestedCustomer.isSuccess ? requestedCustomer.data.id : null

  const serviceSettled = query.service === '' || requestedService.isSuccess || requestedService.isError
  const mustCheckPersonnel = role === 'staff' ? personnelToCheck !== '' : query.personnel !== ''
  const personnelSettled = !mustCheckPersonnel || requestedPersonnel.isSuccess || requestedPersonnel.isError
  const mustCheckCustomer = role !== 'customer' && query.customer !== ''
  const customerSettled = !mustCheckCustomer || requestedCustomer.isSuccess || requestedCustomer.isError
  const catalogReady = organization.isSuccess && today !== null && serviceSettled && personnelSettled && customerSettled

  const notes: string[] = []
  if (query.service !== '' && serviceSettled && !validService) notes.push('Эта услуга недоступна.')
  if (query.personnel !== '' && role !== 'staff' && personnelSettled && !validPersonnel) {
    notes.push('Мастер не найден.')
  }
  if (mustCheckCustomer && customerSettled && !validCustomerId) notes.push('Клиент не найден.')
  const initialNotice = notes.length > 0 ? notes.join(' ') : null

  useEffect(() => {
    if (!stripeReturn) return
    if (orgId !== '' && !orgMismatch && organization.isLoading) return
    let cancelled = false
    void (async () => {
      if (!stripeReturn.bookingId) {
        if (!cancelled) setReturnProblem(cardDeclined)
      } else {
        try {
          const booking = await getBooking(stripeReturn.bookingId, { auth: true })
          if (cancelled) return
          if (stripeReturn.ok) {
            queryClient.setQueryData(['booking', booking.id], booking)
            void queryClient.invalidateQueries({ queryKey: ['bookings'] })
            setScreen({ kind: 'done', booking, intentType: stripeReturn.intentType })
          } else if (stripeReturn.clientSecret && stripeReturn.intentType) {
            setScreen({
              kind: 'card',
              wizard: wizardFromBooking(booking, organization.data?.timezone),
              booking,
              clientSecret: stripeReturn.clientSecret,
              intentType: stripeReturn.intentType,
              notice: cardDeclined,
            })
          } else if (!cancelled) {
            setReturnProblem(cardDeclined)
          }
        } catch (error) {
          if (!cancelled) setReturnProblem(errorText(error))
        }
      }
      if (!cancelled) setParams((current) => withoutStripeParams(current), { replace: true })
    })()
    return () => {
      cancelled = true
    }
  }, [stripeReturn, orgId, orgMismatch, organization.isLoading, organization.data?.timezone, queryClient, setParams])

  useEffect(() => {
    if (!user || !role || stripeReturn || returnProblem || !catalogReady || screen) return
    setScreen({
      kind: 'wizard',
      wizard: startingWizard({
        role,
        customerId: role === 'customer' ? user.customer_id : validCustomerId,
        serviceId: validService?.id ?? null,
        personnelId: role === 'staff' ? (staffPerson?.id ?? null) : (validPersonnel?.id ?? null),
        notice: initialNotice,
      }),
    })
  }, [
    user,
    role,
    stripeReturn,
    returnProblem,
    catalogReady,
    screen,
    validCustomerId,
    validService,
    staffPerson,
    validPersonnel,
    initialNotice,
  ])

  const stepKey = screen?.kind === 'wizard' ? screen.wizard.step : screen?.kind
  useEffect(() => {
    if (!stepKey) return
    if (!opened.current) {
      opened.current = true
      return
    }
    titleRef.current?.focus()
  }, [stepKey])

  function patchWizard(patch: (current: Wizard) => Wizard) {
    setScreen((current) => {
      if (!current || current.kind !== 'wizard') return current
      return { kind: 'wizard', wizard: patch(current.wizard) }
    })
  }

  function restartWizard() {
    if (!user || !role) return
    setReturnProblem(null)
    setScreen({
      kind: 'wizard',
      wizard: startingWizard({
        role,
        customerId: role === 'customer' ? user.customer_id : validCustomerId,
        serviceId: validService?.id ?? null,
        personnelId: role === 'staff' ? (staffPerson?.id ?? null) : (validPersonnel?.id ?? null),
        notice: null,
      }),
    })
  }

  async function submit(current: Wizard) {
    if (current.pending || !current.slot || !current.serviceId || !current.customerId || !current.paymentType) return
    if (stripePublishableKey() === '') {
      patchWizard((wizardState) => ({ ...wizardState, notice: missingStripeKey }))
      return
    }
    patchWizard((wizardState) => ({ ...wizardState, pending: true, notice: null }))
    try {
      const created = await createBooking(
        {
          customer_id: current.customerId,
          service_id: current.serviceId,
          personnel_id: current.slot.personnel_id,
          start: current.slot.start,
          payment_type: current.paymentType,
        },
        { auth: true },
      )
      queryClient.setQueryData(['booking', created.id], created)
      const intentType = readIntentType(created.payment?.intent_type)
      const clientSecret = created.payment?.client_secret?.trim() ?? ''
      if (intentType !== 'setup_intent' || clientSecret === '') {
        patchWizard((wizardState) => ({
          ...wizardState,
          pending: false,
          notice: 'Организация не прислала сохранение карты. Деньги сейчас не списываются, запись не подтверждена.',
        }))
        return
      }
      setScreen({
        kind: 'card',
        wizard: { ...current, pending: false, notice: null },
        booking: created,
        clientSecret,
        intentType,
        notice: null,
      })
    } catch (error) {
      const failure = paymentFailure(error)
      if (failure.backToSlots) {
        void queryClient.invalidateQueries({ queryKey: ['availability', current.serviceId, current.day] })
        setScreen({
          kind: 'wizard',
          wizard: { ...current, pending: false, slot: null, step: 'slot', notice: failure.text },
        })
        return
      }
      patchWizard((wizardState) => ({ ...wizardState, pending: false, notice: failure.text }))
    }
  }

  if (!user || !role) return null

  if (role === 'customer' && query.org === '') {
    return <Navigate to="/catalog" replace />
  }

  if (orgMismatch || orgId === '') {
    return (
      <BookFrame>
        <h2>Эта организация вам недоступна</h2>
      </BookFrame>
    )
  }

  if (organization.isLoading || (stripeReturn && !screen && !returnProblem && !organization.isError)) {
    return (
      <BookFrame>
        <div className="book__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={36} width="40%" />
          <Skeleton height={72} />
        </div>
      </BookFrame>
    )
  }

  if (organization.isError) {
    if (isApiError(organization.error) && (organization.error.status === 404 || organization.error.status === 422)) {
      return (
        <BookFrame>
          <h2>Организация не найдена</h2>
          <p className="book__note">Проверьте ссылку организации.</p>
        </BookFrame>
      )
    }
    return <Failure text={errorText(organization.error)} onRetry={() => void organization.refetch()} />
  }

  if (!today || !timeZone) {
    return (
      <BookFrame>
        <h2>Часовой пояс организации неизвестен</h2>
      </BookFrame>
    )
  }

  if (role === 'customer' && !user.customer_id) {
    return (
      <BookFrame>
        <h2>Запись недоступна</h2>
        <p className="book__note">У аккаунта нет профиля клиента.</p>
      </BookFrame>
    )
  }

  if (role === 'staff' && !user.personnel_id) {
    return (
      <BookFrame>
        <h2>Запись недоступна</h2>
        <p className="book__note">К аккаунту не привязан мастер, поэтому записать клиента нельзя.</p>
      </BookFrame>
    )
  }

  if (role === 'staff' && requestedPersonnel.isLoading) {
    return (
      <BookFrame>
        <div className="book__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
        </div>
      </BookFrame>
    )
  }

  if (role === 'staff' && (requestedPersonnel.isError || !staffPerson)) {
    const missing =
      requestedPersonnel.isError &&
      isApiError(requestedPersonnel.error) &&
      (requestedPersonnel.error.status === 404 || requestedPersonnel.error.status === 422)
    if (requestedPersonnel.isError && !missing) {
      return <Failure text={errorText(requestedPersonnel.error)} onRetry={() => void requestedPersonnel.refetch()} />
    }
    return (
      <BookFrame>
        <h2>Мастер не найден</h2>
        <p className="book__note">К аккаунту не привязан мастер этой организации.</p>
      </BookFrame>
    )
  }

  if (!screen) {
    if (returnProblem) {
      return (
        <BookFrame>
          <ErrorMessage>{returnProblem}</ErrorMessage>
          {catalogReady ? (
            <Button variant="primary" onClick={restartWizard}>
              Записать снова
            </Button>
          ) : (
            <Skeleton height={72} />
          )}
        </BookFrame>
      )
    }
    return (
      <BookFrame>
        <div className="book__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      </BookFrame>
    )
  }

  if (screen.kind === 'done') {
    return (
      <DoneScreen
        booking={screen.booking}
        timeZone={timeZone}
        service={selectedService.data}
        showMoscowDeadline={role === 'admin'}
      />
    )
  }

  if (screen.kind === 'card') {
    const stripe = getStripe()
    const cardBooking = screen.booking
    const cardIntent = screen.intentType
    return (
      <BookFrame>
        <h2 ref={titleRef} tabIndex={-1}>
          Карта
        </h2>
        {role === 'admin' && cardBooking.status === 'held' ? (
          <MoscowDeadline booking={cardBooking} />
        ) : null}
        <MoneyFacts booking={cardBooking} currency={visitCurrency(cardBooking.currency, selectedService.data?.currency)} />
        {stripe ? (
          <Elements stripe={stripe} options={{ clientSecret: screen.clientSecret, locale: 'ru', appearance: stripeAppearance }}>
            <CardForm
              booking={cardBooking}
              paymentType={isPaymentType(cardBooking.payment_type) ? cardBooking.payment_type : null}
              intentType={cardIntent}
              notice={screen.notice}
              onDone={() => {
                queryClient.setQueryData(['booking', cardBooking.id], cardBooking)
                void queryClient.invalidateQueries({ queryKey: ['bookings'] })
                setScreen({ kind: 'done', booking: cardBooking, intentType: cardIntent })
              }}
            />
          </Elements>
        ) : (
          <ErrorMessage>{missingStripeKey}</ErrorMessage>
        )}
        <Button
          variant="quiet"
          onClick={() =>
            setScreen({
              kind: 'wizard',
              wizard: {
                ...screen.wizard,
                step: screen.wizard.day ? 'slot' : 'day',
                slot: null,
                notice: null,
                pending: false,
              },
            })
          }
        >
          Выбрать другое время
        </Button>
      </BookFrame>
    )
  }

  const current = screen.wizard
  const back = previousStep(current.step, role, current.order)
  const selectedMaster = people.data?.find((person) => person.id === current.personnelId)
  const serviceOnlyIds =
    role === 'staff'
      ? (staffPerson?.service_ids ?? [])
      : current.order === 'master'
        ? (selectedMaster?.service_ids ?? [])
        : null
  const masterChoices =
    current.order === 'service' && current.serviceId ? mastersOf(people.data, current.serviceId) : (people.data ?? [])

  return (
    <BookFrame>
      <h2 ref={titleRef} tabIndex={-1}>
        {stepTitle[current.step]}
      </h2>
      {current.notice ? <ErrorMessage>{current.notice}</ErrorMessage> : null}
      <Context
        wizard={current}
        service={selectedService.data}
        people={people.data}
        onService={() => patchWizard((wizardState) => ({ ...wizardState, step: 'service', slot: null, notice: null }))}
        onMaster={
          role === 'staff'
            ? undefined
            : () => patchWizard((wizardState) => ({ ...wizardState, step: 'master', slot: null, notice: null }))
        }
        onDay={() => patchWizard((wizardState) => ({ ...wizardState, step: 'day', slot: null, notice: null }))}
      />
      {current.step === 'customer' ? (
        <CustomerStep
          onPick={(customer) =>
            patchWizard((wizardState) => ({
              ...wizardState,
              customerId: customer.id,
              step: wizardState.serviceId && wizardState.personnelId
                ? 'day'
                : wizardState.serviceId
                  ? 'master'
                  : wizardState.personnelId
                    ? 'service'
                    : role === 'staff'
                      ? 'service'
                      : 'path',
              notice: null,
            }))
          }
        />
      ) : null}
      {current.step === 'path' ? (
        <PathStep
          onService={() =>
            patchWizard((wizardState) => ({
              ...wizardState,
              order: 'service',
              serviceId: null,
              personnelId: role === 'staff' ? wizardState.personnelId : null,
              slot: null,
              step: 'service',
              notice: null,
            }))
          }
          onMaster={() =>
            patchWizard((wizardState) => ({
              ...wizardState,
              order: 'master',
              serviceId: null,
              personnelId: null,
              slot: null,
              step: 'master',
              notice: null,
            }))
          }
        />
      ) : null}
      {current.step === 'master' ? (
        <MasterStep
          people={masterChoices}
          loading={people.isLoading}
          error={people.isError ? people.error : null}
          onRetry={() => void people.refetch()}
          onPick={(person) =>
            patchWizard((wizardState) => ({
              ...wizardState,
              personnelId: person.id,
              slot: null,
              step: wizardState.order === 'service' && wizardState.serviceId ? 'day' : 'service',
              notice: null,
            }))
          }
        />
      ) : null}
      {current.step === 'service' ? (
        <ServiceStep
          orgId={orgId}
          onlyIds={serviceOnlyIds}
          onPick={(service) =>
            patchWizard((wizardState) => ({
              ...wizardState,
              serviceId: service.id,
              personnelId:
                role === 'staff'
                  ? (user.personnel_id ?? wizardState.personnelId)
                  : wizardState.order === 'service'
                    ? null
                    : wizardState.personnelId,
              slot: null,
              step: role === 'staff' || (wizardState.order === 'master' && wizardState.personnelId) ? 'day' : 'master',
              notice: null,
            }))
          }
        />
      ) : null}
      {current.step === 'day' ? (
        <DayStep
          today={today}
          selected={current.day}
          onPick={(day) =>
            patchWizard((wizardState) => ({ ...wizardState, day, slot: null, step: 'slot', notice: null }))
          }
        />
      ) : null}
      {current.step === 'slot' && current.serviceId ? (
        <SlotStep
          slots={slots.data ?? []}
          loading={slots.isLoading}
          error={slots.isError ? slots.error : null}
          onRetry={() => void slots.refetch()}
          people={people.data}
          peopleLoading={people.isLoading}
          peopleError={people.isError ? people.error : null}
          onRetryPeople={() => void people.refetch()}
          timeZone={timeZone}
          personnelId={current.personnelId}
          onPick={(slot) =>
            patchWizard((wizardState) => ({
              ...wizardState,
              slot,
              personnelId: slot.personnel_id,
              step: 'pay',
              notice: null,
            }))
          }
        />
      ) : null}
      {current.step === 'pay' ? (
        <PayStep
          summary={{
            service: selectedService.data?.name ?? null,
            day: current.day ? (formatDayLabel(current.day) ?? current.day) : null,
            time: current.slot ? formatClock(current.slot.start, timeZone) : null,
            master:
              (current.slot?.personnel_id ?? current.personnelId)
                ? people.data?.find((person) => person.id === (current.slot?.personnel_id ?? current.personnelId))?.name.trim() ||
                  null
                : null,
            price: selectedService.data
              ? `${formatDuration(selectedService.data.duration_minutes)} · ${formatPrice(selectedService.data.cost, selectedService.data.currency)}`
              : null,
          }}
          serviceAmount={selectedService.data ? String(selectedService.data.cost) : null}
          currency={selectedService.data?.currency ?? null}
          priceError={selectedService.isError ? errorText(selectedService.error) : null}
          onRetryPrice={() => void selectedService.refetch()}
          paymentType={current.paymentType}
          pending={current.pending}
          onSelect={(paymentType) => patchWizard((wizardState) => ({ ...wizardState, paymentType, notice: null }))}
          onSubmit={() => void submit(current)}
        />
      ) : null}
      {back ? (
        <Button variant="quiet" onClick={() => patchWizard((wizardState) => ({ ...wizardState, step: back, notice: null }))}>
          Назад
        </Button>
      ) : null}
    </BookFrame>
  )
}

function Context({
  wizard,
  service,
  people,
  onService,
  onMaster,
  onDay,
}: {
  wizard: Wizard
  service: Service | undefined
  people: Personnel[] | undefined
  onService: () => void
  onMaster?: () => void
  onDay: () => void
}) {
  if (wizard.step === 'customer' || wizard.step === 'path' || wizard.step === 'pay') return null
  const masterId = wizard.slot?.personnel_id ?? wizard.personnelId
  const master = masterId ? people?.find((person) => person.id === masterId)?.name.trim() : ''
  const showMaster =
    Boolean(master) &&
    wizard.step !== 'master' &&
    (wizard.order === 'master' || wizard.step !== 'service')
  if (wizard.step === 'service' && !showMaster) return null
  return (
    <div className="book__context">
      {showMaster ? (
        <div className="book__note">
          Мастер: {master}
          {onMaster && (wizard.step === 'service' || wizard.step === 'day') ? (
            <Button variant="quiet" onClick={onMaster}>
              Изменить
            </Button>
          ) : null}
        </div>
      ) : null}
      {service && wizard.step !== 'service' ? (
        <div className="book__note">
          Услуга: {service.name}
          <Button variant="quiet" onClick={onService}>
            Изменить
          </Button>
        </div>
      ) : null}
      {wizard.day && wizard.step !== 'day' ? (
        <div className="book__note">
          День: {formatDayLabel(wizard.day) ?? wizard.day}
          {wizard.step === 'slot' ? (
            <Button variant="quiet" onClick={onDay}>
              Изменить
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function MoscowDeadline({ booking }: { booking: Booking }) {
  const deadline = formatVisitMoment(booking.confirm_until_msk ?? booking.held_until ?? '', moscowTimeZone)
  if (!deadline) return <p className="book__note">Срок подтверждения по Москве не пришёл от организации.</p>
  return <p className="book__note">Подтвердить до {deadline} по Москве</p>
}

function DoneScreen({
  booking,
  timeZone,
  service,
  showMoscowDeadline,
}: {
  booking: Booking
  timeZone: string
  service: Service | undefined
  showMoscowDeadline: boolean
}) {
  const paymentType = isPaymentType(booking.payment_type) ? booking.payment_type : null
  return (
    <BookFrame>
      <h2>Готово</h2>
      {isBookingStatus(booking.status) ? (
        <BookingStatus code={booking.status} />
      ) : (
        <Status tone="pending">Неизвестный статус</Status>
      )}
      {booking.status === 'held' ? <HoldClock until={booking.held_until} timeZone={timeZone} /> : null}
      {showMoscowDeadline && booking.status === 'held' ? <MoscowDeadline booking={booking} /> : null}
      <MoneyFacts booking={booking} currency={visitCurrency(booking.currency, service?.currency)} />
      <p className="book__note">{paymentType ? whatHappensNext(paymentType) : 'Запись ждёт подтверждения администратора.'}</p>
      <Link className="button button--primary" to={`/visits/${booking.id}`}>
        Открыть визит
      </Link>
    </BookFrame>
  )
}
