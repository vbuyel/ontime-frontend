import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { getBooking } from '@/api/bookings.ts'
import { isApiError } from '@/api/http.ts'
import type { Role } from '@/api/types.ts'
import { isOwnStaffVisit } from '@/features/visits/actions.ts'
import { VisitCard } from '@/features/visits/VisitCard.tsx'
import { errorText, isMissingBooking } from '@/features/visits/useVisitFacts.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { Button } from '@/ui/Button.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './visits.css'

export function VisitPage() {
  const { id = '' } = useParams()
  const auth = useAuth()
  const role = auth.user?.role
  const booking = useQuery({
    queryKey: ['booking', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => getBooking(id, { auth: true, signal }),
  })

  const foreign =
    role === 'staff' && booking.isSuccess && !isOwnStaffVisit(auth.user?.personnel_id, booking.data)
  const refused =
    role === 'staff' &&
    booking.isError &&
    isApiError(booking.error) &&
    (booking.error.status === 403 || booking.error.status === 404 || booking.error.status === 422)

  if (id === '' || foreign || refused || (booking.isError && isMissingBooking(booking.error))) {
    return <VisitMissing role={role} />
  }

  return (
    <div className="visits">
      <h1>Визит</h1>
      {role === 'customer' ? (
        <Link className="text-link" to="/visits">
          Мои визиты
        </Link>
      ) : null}
      {role === 'staff' ? (
        <Link className="text-link" to="/work">
          Сегодня
        </Link>
      ) : null}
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
        <VisitCard
          booking={booking.data}
          role={role}
          showClient={role === 'staff' || role === 'admin'}
          showMoscowDeadline={role === 'admin'}
        />
      )}
    </div>
  )
}

function VisitMissing({ role }: { role: Role | undefined }) {
  return (
    <div className="visits">
      <h1>Запись не найдена</h1>
      <p className="visits__note">Этой записи нет или она вам недоступна.</p>
      {role === 'customer' ? (
        <Link className="button button--normal" to="/visits">
          Мои визиты
        </Link>
      ) : null}
      {role === 'staff' ? (
        <Link className="button button--normal" to="/work">
          Сегодня
        </Link>
      ) : null}
    </div>
  )
}
