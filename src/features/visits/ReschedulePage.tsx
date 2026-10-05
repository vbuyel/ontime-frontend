import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { listSlots } from '@/api/availability.ts'
import { getBooking, rescheduleBooking } from '@/api/bookings.ts'
import { isApiError } from '@/api/http.ts'
import type { Booking, Role, Slot } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { slotTaken, slotTakenDetail } from '@/features/booking/copy.ts'
import { DayStep, SlotStep } from '@/features/booking/steps.tsx'
import { salonDay } from '@/features/booking/time.ts'
import { canChangeVisit, sameInstant } from '@/features/visits/actions.ts'
import { formatVisitInterval } from '@/features/visits/format.ts'
import { errorText, isMissingBooking, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import '@/features/booking/booking.css'
import './visits.css'

const windowEndedDetail = 'The confirmation window for this booking has ended'
const holdExpiredDetail = 'The hold on this booking has expired'
const slotGoneDetail = 'Time slot is no longer available'

export function ReschedulePage() {
  const { id = '' } = useParams()
  const auth = useAuth()
  const booking = useQuery({
    queryKey: ['booking', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => getBooking(id, { auth: true, signal }),
  })

  if (id === '' || (booking.isError && isMissingBooking(booking.error))) {
    return <RescheduleMissing role={auth.user?.role} />
  }

  return (
    <div className="visits">
      <h1>Перенос</h1>
      {booking.isPending ? (
        <div className="visits__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={240} />
        </div>
      ) : booking.isError ? (
        <div className="visits__list">
          <ErrorMessage>{errorText(booking.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void booking.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <RescheduleForm booking={booking.data} role={auth.user?.role} />
      )}
    </div>
  )
}

function RescheduleForm({ booking, role }: { booking: Booking; role: Role | undefined }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const facts = useVisitFacts(booking, false)
  const timeZone = facts.organization.data?.timezone
  const today = timeZone ? salonDay(timeZone, new Date()) : null
  const visitDay = timeZone ? salonDay(timeZone, new Date(booking.start)) : null
  const [day, setDay] = useState<string | null>(null)
  const [chosen, setChosen] = useState<Slot | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!today) return
    setDay((current) => current ?? (visitDay && visitDay >= today ? visitDay : today))
  }, [today, visitDay])

  const slots = useQuery({
    queryKey: ['availability', booking.service_id, day ?? ''],
    enabled: Boolean(day) && role !== undefined && role !== 'staff' && canChangeVisit(role, booking.status),
    retry: false,
    queryFn: ({ signal }) => listSlots({ service_id: booking.service_id, day: day ?? '' }, { signal }),
  })

  if (!role || role === 'staff' || !canChangeVisit(role, booking.status)) {
    return (
      <>
        <p className="visits__note">Эту запись уже нельзя перенести.</p>
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          К визиту
        </Link>
      </>
    )
  }

  const current = timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null
  const offered = (slots.data ?? []).filter(
    (slot) => slot.personnel_id === booking.personnel_id && !sameInstant(slot.start, booking.start),
  )

  function pickDay(next: string) {
    setDay(next)
    setChosen(null)
    setNotice(null)
  }

  async function move() {
    if (!chosen || !day || pending) return
    setPending(true)
    setNotice(null)
    try {
      const updated = await rescheduleBooking(booking.id, chosen.start, { auth: true })
      queryClient.setQueryData(['booking', updated.id], updated)
      void queryClient.invalidateQueries({ queryKey: ['bookings'] })
      navigate(`/visits/${updated.id}`)
    } catch (error) {
      setPending(false)
      void queryClient.invalidateQueries({ queryKey: ['booking', booking.id] })
      if (isApiError(error) && error.status === 409 && (error.detail === slotTakenDetail || error.detail === slotGoneDetail)) {
        setChosen(null)
        void queryClient.invalidateQueries({ queryKey: ['availability', booking.service_id, day] })
        setNotice(slotTaken)
        return
      }
      if (isApiError(error) && (error.detail === windowEndedDetail || error.detail === holdExpiredDetail)) {
        setNotice('Срок подтверждения вышел. Запись не перенесена.')
        return
      }
      setNotice(errorText(error))
    }
  }

  return (
    <>
      <Link className="text-link" to={`/visits/${booking.id}`}>
        К визиту
      </Link>
      <p className="visits__note">
        Сейчас:{' '}
        {facts.organization.isPending ? 'загружаем время' : current ?? 'время организации неизвестно'}
      </p>
      {notice ? (
        <div className="visits__list">
          <ErrorMessage>{notice}</ErrorMessage>
        </div>
      ) : null}
      {facts.organization.isPending || (timeZone && today && !day) ? (
        <div className="visits__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={180} />
        </div>
      ) : facts.organization.isError || !timeZone || !today || !day ? (
        <div className="visits__list">
          <ErrorMessage>
            {facts.organization.isError ? errorText(facts.organization.error) : 'Время организации неизвестно'}
          </ErrorMessage>
          <Button variant="normal" onClick={() => void facts.organization.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <div className="book">
          <DayStep today={today} selected={day} onPick={pickDay} />
          <SlotStep
            slots={offered}
            loading={slots.isLoading}
            error={slots.isError ? slots.error : null}
            onRetry={() => void slots.refetch()}
            people={facts.personnel.data ? [facts.personnel.data] : []}
            peopleLoading={facts.personnel.isPending}
            peopleError={facts.personnel.isError ? facts.personnel.error : null}
            onRetryPeople={() => void facts.personnel.refetch()}
            timeZone={timeZone}
            personnelId={booking.personnel_id}
            selectedStart={chosen?.start ?? null}
            onPick={(slot) => {
              setChosen(slot)
              setNotice(null)
            }}
          />
          <Button variant="primary" disabled={pending || chosen === null} aria-busy={pending || undefined} onClick={() => void move()}>
            {pending ? 'Переносим…' : 'Перенести'}
          </Button>
        </div>
      )}
    </>
  )
}

function RescheduleMissing({ role }: { role: Role | undefined }) {
  return (
    <div className="visits">
      <h1>Запись не найдена</h1>
      <p className="visits__note">Этой записи нет или она вам недоступна.</p>
      {role === 'customer' ? (
        <Link className="button button--normal" to="/visits">
          Мои визиты
        </Link>
      ) : null}
    </div>
  )
}
