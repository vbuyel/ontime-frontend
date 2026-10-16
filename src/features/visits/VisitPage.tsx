import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { bookingsApi } from '@/api/bookings.ts'
import { isApiError } from '@/api/http.ts'
import type { Booking, Role, User } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { can } from '@/auth/roles.ts'
import { isOwnStaffVisit } from '@/features/visits/actions.ts'
import { errorText, isMissingBooking } from '@/features/visits/useVisitFacts.ts'
import { VisitCard } from '@/features/visits/VisitCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import './visits.css'

type BookingQuery = ReturnType<typeof useBooking>

function useBooking(id: string) {
  return useQuery({
    queryKey: ['booking', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => bookingsApi.getById(id, { auth: true, signal }),
  })
}

/** Where a person goes back to from a visit: a client to their visits, a master to their day. */
function backLink(role: Role | undefined): { to: string; label: string } | null {
  if (can(role, 'shopAsClient')) return { to: '/visits', label: 'Мои визиты' }
  if (can(role, 'actForOwnMasterOnly')) return { to: '/work', label: 'Сегодня' }
  return null
}

/** A master sees only their own visits; another master's (or a refused one) looks missing. */
function isHidden(user: User | null, booking: BookingQuery): boolean {
  if (booking.isError && isMissingBooking(booking.error)) return true
  if (!can(user?.role, 'actForOwnMasterOnly')) return false
  if (booking.isSuccess) return !isOwnStaffVisit(user?.personnel_id, booking.data)
  return booking.isError && isApiError(booking.error) && [403, 404, 422].includes(booking.error.status)
}

export function VisitPage() {
  const { id = '' } = useParams()
  const user = useAuth().user
  const booking = useBooking(id)
  const back = backLink(user?.role)
  if (id === '' || isHidden(user, booking)) return <VisitMissing role={user?.role} />
  return (
    <div className="visits">
      <h1>Визит</h1>
      {back ? (
        <Link className="text-link" to={back.to}>
          {back.label}
        </Link>
      ) : null}
      <BookingState booking={booking} role={user?.role} />
    </div>
  )
}

function BookingState({ booking, role }: { booking: BookingQuery; role: Role | undefined }) {
  if (booking.isPending) return <LoadingBlock className="visits__list" bars={[240]} />
  if (booking.isError) {
    const message = errorText(booking.error)
    return <RetryBlock className="visits__list" message={message} onRetry={() => void booking.refetch()} />
  }
  return <RoleVisitCard booking={booking.data} role={role} />
}

function RoleVisitCard({ booking, role }: { booking: Booking; role: Role | undefined }) {
  return (
    <VisitCard
      booking={booking}
      role={role}
      showClient={can(role, 'workForBusiness')}
      showMoscowDeadline={can(role, 'confirmVisits')}
    />
  )
}

function VisitMissing({ role }: { role: Role | undefined }) {
  const back = backLink(role)
  return (
    <div className="visits">
      <h1>Запись не найдена</h1>
      <p className="visits__note">Этой записи нет или она вам недоступна.</p>
      {back ? (
        <Link className="button button--normal" to={back.to}>
          {back.label}
        </Link>
      ) : null}
    </div>
  )
}
