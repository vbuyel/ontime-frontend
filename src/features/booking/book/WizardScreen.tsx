import { useQuery } from '@tanstack/react-query'
import type { ReactNode, RefObject } from 'react'
import { availabilityApi } from '@/api/availability.ts'
import { servicesApi } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { stepTitle, type BookStep, type BookingFlow, type Screen, type Wizard } from '@/features/booking/book/flow.ts'
import { BookFrame } from '@/features/booking/book/frame.tsx'
import type { BookSources } from '@/features/booking/book/sources.ts'
import { StepContext } from '@/features/booking/book/StepContext.tsx'
import {
  CustomerStep,
  DayStep,
  MasterStep,
  PathStep,
  PayStep,
  ServiceStep,
  SlotStep,
  WatchForm,
  errorText,
  loadedFrom,
} from '@/features/booking/steps.tsx'
import { formatClock, formatDayLabel } from '@/features/booking/time.ts'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'

/** The service picked so far (or of the finished booking), loaded for prices and names. */
export function useSelectedService(screen: Screen | null) {
  const wizard = screen && screen.kind !== 'done' ? screen.wizard : null
  const serviceId = screen?.kind === 'done' ? screen.booking.service_id : (wizard?.serviceId ?? '')
  return useQuery({
    queryKey: ['service', serviceId],
    enabled: serviceId !== '',
    retry: false,
    staleTime: 60_000,
    queryFn: ({ signal }) => servicesApi.getById(serviceId, { signal }),
  })
}

export type ServiceQuery = ReturnType<typeof useSelectedService>

function useSlots(wizard: Wizard) {
  return useQuery({
    queryKey: ['availability', wizard.serviceId ?? '', wizard.day ?? ''],
    enabled: Boolean(wizard.serviceId && wizard.day),
    retry: false,
    queryFn: ({ signal }) =>
      availabilityApi.listSlots({ service_id: wizard.serviceId ?? '', day: wizard.day ?? '' }, { signal }),
  })
}

/** Everything a step needs: the wizard, its rules, the loaded data and the ways to move on. */
export type WizardView = {
  wizard: Wizard
  flow: BookingFlow
  sources: BookSources
  service: ServiceQuery
  timeZone: string
  today: string
  patch: (move: (current: Wizard) => Wizard) => void
  submit: (current: Wizard) => Promise<void>
}

type WizardScreenProps = { view: WizardView; titleRef: RefObject<HTMLHeadingElement | null> }

export function WizardScreen({ view, titleRef }: WizardScreenProps) {
  const { wizard, flow, patch } = view
  const back = flow.previous(wizard.step, wizard.order)
  return (
    <BookFrame>
      <h2 ref={titleRef} tabIndex={-1}>
        {stepTitle[wizard.step]}
      </h2>
      {wizard.notice ? <ErrorMessage>{wizard.notice}</ErrorMessage> : null}
      <WizardContext view={view} />
      <CurrentStep view={view} />
      {back ? (
        <Button variant="quiet" onClick={() => patch((current) => flow.back(current, back))}>
          Назад
        </Button>
      ) : null}
    </BookFrame>
  )
}

function WizardContext({ view }: { view: WizardView }) {
  const { wizard, flow, patch } = view
  const reopen = (step: BookStep) => () => patch((current) => flow.reopen(current, step))
  return (
    <StepContext
      wizard={wizard}
      service={view.service.data}
      people={view.sources.people.data}
      onService={reopen('service')}
      onMaster={flow.choosesMaster ? reopen('master') : undefined}
      onDay={reopen('day')}
    />
  )
}

const STEP_VIEWS: Record<BookStep, (props: { view: WizardView }) => ReactNode> = {
  customer: ClientChoice,
  path: PathChoice,
  master: MasterChoice,
  service: ServiceChoice,
  day: DayChoice,
  slot: SlotChoice,
  pay: PayChoice,
}

function CurrentStep({ view }: { view: WizardView }) {
  const StepView = STEP_VIEWS[view.wizard.step]
  return <StepView view={view} />
}

function ClientChoice({ view: { flow, patch } }: { view: WizardView }) {
  return <CustomerStep onPick={(customer) => patch((current) => flow.pickClient(current, customer.id))} />
}

function PathChoice({ view: { flow, patch } }: { view: WizardView }) {
  return (
    <PathStep
      onService={() => patch((current) => flow.startWithService(current))}
      onMaster={() => patch((current) => flow.startWithMaster(current))}
    />
  )
}

/** Masters who do the chosen service (service first), or every master (master first). */
function masterChoices(wizard: Wizard, people: Personnel[] | undefined): Personnel[] {
  const serviceId = wizard.order === 'service' ? wizard.serviceId : null
  if (!serviceId) return people ?? []
  return (people ?? []).filter((person) => (person.service_ids ?? []).includes(serviceId))
}

function MasterChoice({ view: { wizard, flow, patch, sources } }: { view: WizardView }) {
  const people = loadedFrom(sources.people, undefined)
  const masters = { ...people, data: masterChoices(wizard, people.data) }
  return <MasterStep masters={masters} onPick={(person) => patch((current) => flow.pickMaster(current, person))} />
}

/** A master offers only their own services; with no master chosen yet, every service. */
function serviceOnlyIds({ wizard, flow, sources }: WizardView): string[] | null {
  if (!flow.choosesMaster) return sources.choices.staffPerson?.service_ids ?? []
  if (wizard.order !== 'master') return null
  const master = sources.people.data?.find((person) => person.id === wizard.personnelId)
  return master?.service_ids ?? []
}

function ServiceChoice({ view }: { view: WizardView }) {
  const { flow, patch } = view
  return (
    <ServiceStep
      orgId={view.sources.orgId}
      onlyIds={serviceOnlyIds(view)}
      onPick={(service: Service) => patch((current) => flow.pickService(current, service))}
    />
  )
}

function DayChoice({ view: { wizard, flow, patch, today } }: { view: WizardView }) {
  return (
    <DayStep today={today} selected={wizard.day} onPick={(day) => patch((current) => flow.pickDay(current, day))} />
  )
}

function SlotChoice({ view }: { view: WizardView }) {
  const { wizard, flow, patch, sources } = view
  const slots = useSlots(wizard)
  if (!wizard.serviceId) return null
  return (
    <>
      <SlotStep
        slots={loadedFrom(slots, [])}
        people={loadedFrom(sources.people, undefined)}
        timeZone={view.timeZone}
        personnelId={wizard.personnelId}
        onPick={(slot) => patch((current) => flow.pickSlot(current, slot))}
      />
      {wizard.day && view.timeZone ? (
        <WatchForm
          key={`${wizard.serviceId}|${wizard.personnelId}|${wizard.day}`}
          serviceId={wizard.serviceId}
          personnelId={wizard.personnelId}
          day={wizard.day}
          timeZone={view.timeZone}
        />
      ) : null}
    </>
  )
}

function paySummary({ wizard, service, sources, timeZone }: WizardView) {
  const masterId = wizard.slot?.personnel_id ?? wizard.personnelId
  const master = masterId ? sources.people.data?.find((person) => person.id === masterId)?.name.trim() || null : null
  const data = service.data
  return {
    service: data?.name ?? null,
    day: wizard.day ? (formatDayLabel(wizard.day) ?? wizard.day) : null,
    time: wizard.slot ? formatClock(wizard.slot.start, timeZone) : null,
    master,
    price: data ? `${formatDuration(data.duration_minutes)} · ${formatPrice(data.cost, data.currency)}` : null,
  }
}

function PayChoice({ view }: { view: WizardView }) {
  const { wizard, flow, patch, service } = view
  return (
    <PayStep
      summary={paySummary(view)}
      serviceAmount={service.data ? String(service.data.cost) : null}
      currency={service.data?.currency ?? null}
      priceError={service.isError ? errorText(service.error) : null}
      onRetryPrice={() => void service.refetch()}
      paymentType={wizard.paymentType}
      pending={wizard.pending}
      onSelect={(paymentType) => patch((current) => flow.pickPayment(current, paymentType))}
      onSubmit={() => void view.submit(wizard)}
    />
  )
}
