import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { availabilityApi } from '@/api/availability.ts'
import { bookingsApi } from '@/api/bookings.ts'
import { isApiError } from '@/api/http.ts'
import type { Booking, Role, Slot } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { slotTaken, slotTakenDetail } from '@/features/booking/copy.ts'
import { DayStep, SlotStep, loadedFrom, type Loaded } from '@/features/booking/steps.tsx'
import { salonDay } from '@/features/booking/time.ts'
import { canChangeVisit, sameInstant } from '@/features/visits/actions.ts'
import { formatVisitInterval } from '@/features/visits/format.ts'
import { errorText, isMissingBooking, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { BusyButton } from '@/ui/BusyButton.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import '@/features/booking/booking.css'
import './visits.css'

const windowEndedDetail = 'The confirmation window for this booking has ended'
const holdExpiredDetail = 'The hold on this booking has expired'
const slotGoneDetail = 'Time slot is no longer available'

type Facts = ReturnType<typeof useVisitFacts>

function useBooking(id: string) {
  return useQuery({
    queryKey: ['booking', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => bookingsApi.getById(id, { auth: true, signal }),
  })
}

export function ReschedulePage() {
  const { id = '' } = useParams()
  const role = useAuth().user?.role
  const booking = useBooking(id)
  if (id === '' || (booking.isError && isMissingBooking(booking.error))) return <RescheduleMissing role={role} />
  return (
    <div className="visits">
      <h1>Перенос</h1>
      <BookingState booking={booking} role={role} />
    </div>
  )
}

function BookingState({ booking, role }: { booking: ReturnType<typeof useBooking>; role: Role | undefined }) {
  if (booking.isPending) return <LoadingBlock className="visits__list" bars={[240]} />
  if (booking.isError) {
    return (
      <RetryBlock className="visits__list" message={errorText(booking.error)} onRetry={() => void booking.refetch()} />
    )
  }
  if (!canChangeVisit(role, booking.data.status)) return <NotMovable booking={booking.data} />
  return <RescheduleForm booking={booking.data} />
}

function NotMovable({ booking }: { booking: Booking }) {
  return (
    <>
      <p className="visits__note">Эту запись уже нельзя перенести.</p>
      <Link className="button button--normal" to={`/visits/${booking.id}`}>
        К визиту
      </Link>
    </>
  )
}

/** The day shown first: the visit's own day if it is not past, otherwise today. */
function useMoveDay(booking: Booking, timeZone: string | undefined) {
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const visitDay = timeZone ? salonDay(timeZone, new Date(booking.start)) : null
  const [day, setDay] = useState<string | null>(null)
  useEffect(() => {
    if (!today) return
    setDay((current) => current ?? (visitDay && visitDay >= today ? visitDay : today))
  }, [today, visitDay])
  return { today, day, setDay }
}

function useSlots(booking: Booking, day: string | null) {
  return useQuery({
    queryKey: ['availability', booking.service_id, day ?? ''],
    enabled: Boolean(day),
    retry: false,
    queryFn: ({ signal }) => availabilityApi.listSlots({ service_id: booking.service_id, day: day ?? '' }, { signal }),
  })
}

type MoveFailure = { text: string; slotGone: boolean }

function moveFailure(error: unknown): MoveFailure {
  if (!isApiError(error)) return { text: errorText(error), slotGone: false }
  if (error.status === 409 && (error.detail === slotTakenDetail || error.detail === slotGoneDetail)) {
    return { text: slotTaken, slotGone: true }
  }
  if (error.detail === windowEndedDetail || error.detail === holdExpiredDetail) {
    return { text: 'Срок подтверждения вышел. Запись не перенесена.', slotGone: false }
  }
  return { text: errorText(error), slotGone: false }
}

/** Picking a day and a time, and moving the visit there. */
function useMoveState(booking: Booking, timeZone: string | undefined) {
  const days = useMoveDay(booking, timeZone)
  const [chosen, setChosen] = useState<Slot | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  function pickDay(next: string) {
    days.setDay(next)
    setChosen(null)
    setNotice(null)
  }
  function pickSlot(slot: Slot) {
    setChosen(slot)
    setNotice(null)
  }
  const mover = useMover(booking, { day: days.day, chosen, setChosen, setNotice })
  return { ...days, chosen, notice, pickDay, pickSlot, ...mover }
}

type MoverState = {
  day: string | null
  chosen: Slot | null
  setChosen: (slot: Slot | null) => void
  setNotice: (notice: string | null) => void
}

/** A refused move reloads the visit; a taken time also reloads that day's times. */
function useMoveFailed(booking: Booking, { day, setChosen, setNotice }: MoverState) {
  const queryClient = useQueryClient()
  return (error: unknown) => {
    const failure = moveFailure(error)
    void queryClient.invalidateQueries({ queryKey: ['booking', booking.id] })
    if (failure.slotGone) {
      setChosen(null)
      void queryClient.invalidateQueries({ queryKey: ['availability', booking.service_id, day] })
    }
    setNotice(failure.text)
  }
}

/** Stores the moved visit and opens it. */
function useMoved() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  return (updated: Booking) => {
    queryClient.setQueryData(['booking', updated.id], updated)
    void queryClient.invalidateQueries({ queryKey: ['bookings'] })
    navigate(`/visits/${updated.id}`)
  }
}

function useMover(booking: Booking, state: MoverState) {
  const { day, chosen, setNotice } = state
  const [pending, setPending] = useState(false)
  const moved = useMoved()
  const failed = useMoveFailed(booking, state)
  async function move() {
    if (!chosen || !day || pending) return
    setPending(true)
    setNotice(null)
    try {
      moved(await bookingsApi.reschedule(booking.id, chosen.start, { auth: true }))
    } catch (error) {
      setPending(false)
      failed(error)
    }
  }
  return { pending, move }
}

type MoveState = ReturnType<typeof useMoveState>

function RescheduleForm({ booking }: { booking: Booking }) {
  const facts = useVisitFacts(booking, false)
  const timeZone = facts.organization.data?.timezone
  const state = useMoveState(booking, timeZone)
  const current = timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null
  return (
    <>
      <Link className="text-link" to={`/visits/${booking.id}`}>
        К визиту
      </Link>
      <CurrentTime pending={facts.organization.isPending} current={current} />
      {state.notice ? (
        <div className="visits__list">
          <ErrorMessage>{state.notice}</ErrorMessage>
        </div>
      ) : null}
      <MoveBody booking={booking} facts={facts} state={state} timeZone={timeZone} />
    </>
  )
}

function CurrentTime({ pending, current }: { pending: boolean; current: string | null }) {
  return (
    <p className="visits__note">
      Сейчас:{' '}
      {pending ? 'загружаем время' : current ?? 'время организации неизвестно'}
    </p>
  )
}

type MoveBodyProps = { booking: Booking; facts: Facts; state: MoveState; timeZone: string | undefined }

function MoveBody({ booking, facts, state, timeZone }: MoveBodyProps) {
  const { today, day } = state
  if (facts.organization.isPending || (timeZone && today && !day)) {
    return <LoadingBlock className="visits__list" bars={[180]} />
  }
  if (facts.organization.isError || !timeZone || !today || !day) {
    const message = facts.organization.isError ? errorText(facts.organization.error) : 'Время организации неизвестно'
    return <RetryBlock className="visits__list" message={message} onRetry={() => void facts.organization.refetch()} />
  }
  return (
    <div className="book">
      <DayStep today={today} selected={day} onPick={state.pickDay} />
      <MoveSlots booking={booking} facts={facts} state={state} timeZone={timeZone} />
      <MoveButton state={state} />
    </div>
  )
}

function MoveButton({ state }: { state: MoveState }) {
  return (
    <BusyButton
      variant="primary"
      pending={state.pending}
      disabled={state.pending || state.chosen === null}
      busyLabel="Переносим…"
      onClick={() => void state.move()}
    >
      Перенести
    </BusyButton>
  )
}

/** The visit's own master only; the visit's current time is not offered. */
function offeredSlots(booking: Booking, slots: Slot[]): Slot[] {
  return slots.filter((slot) => slot.personnel_id === booking.personnel_id && !sameInstant(slot.start, booking.start))
}

function visitMaster(facts: Facts): Loaded<NonNullable<Facts['personnel']['data']>[]> {
  const personnel = facts.personnel
  return {
    data: personnel.data ? [personnel.data] : [],
    loading: personnel.isPending,
    error: personnel.isError ? personnel.error : null,
    onRetry: () => void personnel.refetch(),
  }
}

function MoveSlots({ booking, facts, state, timeZone }: MoveBodyProps & { timeZone: string }) {
  const slots = loadedFrom(useSlots(booking, state.day), [])
  return (
    <SlotStep
      slots={{ ...slots, data: offeredSlots(booking, slots.data) }}
      people={visitMaster(facts)}
      timeZone={timeZone}
      personnelId={booking.personnel_id}
      selectedStart={state.chosen?.start ?? null}
      onPick={state.pickSlot}
    />
  )
}

function RescheduleMissing({ role }: { role: Role | undefined }) {
  return (
    <div className="visits">
      <h1>Запись не найдена</h1>
      <p className="visits__note">Этой записи нет или она вам недоступна.</p>
      {can(role, 'shopAsClient') ? (
        <Link className="button button--normal" to="/visits">
          Мои визиты
        </Link>
      ) : null}
    </div>
  )
}
