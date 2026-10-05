import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { listBookings } from '@/api/bookings.ts'
import { deleteCustomer, getCustomer } from '@/api/customers.ts'
import { isApiError, type Page } from '@/api/http.ts'
import type { Booking, Customer } from '@/api/types.ts'
import { ClientDialog } from '@/features/clients/ClientDialog.tsx'
import { deleteClientError, activeClientReason, visitBlocksRemoval } from '@/features/clients/form.ts'
import { customerName, formatVisitInterval, isBookingStatus } from '@/features/visits/format.ts'
import { errorText, surfacedError, useVisitFacts } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { Dialog } from '@/ui/Dialog.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { BookingStatus, Status } from '@/ui/Status.tsx'
import './clients.css'
import '@/features/visits/visits.css'

const pageLimit = 50

type BookingPages = UseInfiniteQueryResult<InfiniteData<Page<Booking>>, Error>

function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      setNow(Date.now())
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return now
}

function pageItems(query: BookingPages): Booking[] {
  return query.data?.pages.flatMap((page) => page.items) ?? []
}

function isMissingClient(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

export function ClientPage() {
  const { id = '' } = useParams()
  const customer = useQuery({
    queryKey: ['customer', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => getCustomer(id, { auth: true, signal }),
  })

  if (id === '' || (customer.isError && isMissingClient(customer.error))) {
    return (
      <div className="clients">
        <h1>Клиент</h1>
        <EmptyState title="Клиент не найден" action={<Link className="button button--normal" to="/clients">К списку</Link>} />
      </div>
    )
  }

  return (
    <div className="clients">
      <h1>Клиент</h1>
      <Link className="text-link" to="/clients">
        Все клиенты
      </Link>
      {customer.isPending ? (
        <div className="clients__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={120} />
        </div>
      ) : customer.isError ? (
        <div className="clients__list">
          <ErrorMessage>{errorText(customer.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void customer.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        <ClientCard customer={customer.data} />
      )}
    </div>
  )
}

function ClientCard({ customer }: { customer: Customer }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const now = useNow()
  const [editing, setEditing] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [blocked, setBlocked] = useState(false)

  const visits = useInfiniteQuery({
    queryKey: ['bookings', 'customer', customer.id],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listBookings({ customer_id: customer.id, cursor: pageParam, limit: pageLimit }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const items = pageItems(visits)
  const activeShown = visits.isSuccess && items.some((booking) => visitBlocksRemoval(booking, now))
  const removalClosed = activeShown || blocked

  return (
    <>
      <section className="visit-card" aria-label="Контакты">
        <h2>{customerName(customer)}</h2>
        <dl className="clients__facts">
          <dt>Телефон</dt>
          <dd>{customer.phone}</dd>
          <dt>Почта</dt>
          <dd>{customer.email?.trim() || 'Не указана'}</dd>
        </dl>
        <div className="clients__actions">
          <Link className="button button--primary" to={`/book?customer=${encodeURIComponent(customer.id)}`}>
            Записать
          </Link>
          <Button variant="normal" onClick={() => setEditing(true)}>
            Изменить
          </Button>
          {visits.isPending ? null : removalClosed ? (
            <Button variant="danger" disabled aria-describedby="client-delete-block">
              Удалить
            </Button>
          ) : (
            <Button
              variant="danger"
              onClick={() => {
                setDeleteError(null)
                setConfirmDelete(true)
              }}
            >
              Удалить
            </Button>
          )}
        </div>
        {removalClosed ? (
          <p className="clients__lock" id="client-delete-block">
            {activeClientReason}
          </p>
        ) : null}
        {deleteError ? <ErrorMessage>{deleteError}</ErrorMessage> : null}
      </section>

      <section className="clients__list" aria-label="Визиты клиента">
        <h2>Визиты</h2>
        <VisitList query={visits} />
      </section>

      {editing ? (
        <ClientDialog customer={customer} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />
      ) : null}
      {confirmDelete ? (
        <DeleteDialog
          onClose={() => setConfirmDelete(false)}
          onDeleted={() => {
            queryClient.removeQueries({ queryKey: ['customer', customer.id] })
            void queryClient.invalidateQueries({ queryKey: ['customers'] })
            void queryClient.invalidateQueries({ queryKey: ['booking', 'customers'] })
            navigate('/clients')
          }}
          onRefused={(text, active) => {
            setConfirmDelete(false)
            if (active) {
              setBlocked(true)
              setDeleteError(null)
              return
            }
            setDeleteError(text)
          }}
          customerId={customer.id}
        />
      ) : null}
    </>
  )
}

function VisitList({ query }: { query: BookingPages }) {
  if (query.isPending) {
    return (
      <div className="clients__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={88} />
        <Skeleton height={88} />
      </div>
    )
  }

  if (query.isError && !query.data) {
    return (
      <div className="clients__list">
        <ErrorMessage>{errorText(query.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  const items = pageItems(query)
  if (items.length === 0) return <EmptyState title="Визитов пока нет" />

  return (
    <div className="clients__list" aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((booking) => (
        <VisitRow key={booking.id} booking={booking} />
      ))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      {query.hasNextPage ? (
        <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </div>
  )
}

function VisitRow({ booking }: { booking: Booking }) {
  const facts = useVisitFacts(booking, false)
  const timeZone = facts.organization.data?.timezone
  const when = timeZone ? formatVisitInterval(booking.start, booking.end, timeZone) : null
  const serviceName = facts.service.data?.name

  return (
    <ListCard title={when ?? 'Время организации неизвестно'}>
      {facts.service.isPending ? <Skeleton width="70%" height={20} /> : null}
      {serviceName ? <span className="visit-row__line">{serviceName}</span> : null}
      {facts.service.isError ? (
        <span className="visit-row__line">
          {surfacedError(facts.service.error) ? 'Не удалось загрузить услугу' : 'Услуга недоступна'}
        </span>
      ) : null}
      {isBookingStatus(booking.status) ? (
        <BookingStatus code={booking.status} />
      ) : (
        <Status tone="pending">Неизвестный статус</Status>
      )}
      <div className="visit-row__action">
        <Link className="button button--normal" to={`/visits/${booking.id}`}>
          Открыть
        </Link>
      </div>
    </ListCard>
  )
}

function DeleteDialog({
  customerId,
  onClose,
  onDeleted,
  onRefused,
}: {
  customerId: string
  onClose: () => void
  onDeleted: () => void
  onRefused: (text: string, active: boolean) => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    if (pending) return
    setPending(true)
    setError(null)
    try {
      await deleteCustomer(customerId, { auth: true })
      onDeleted()
    } catch (failure) {
      const result = deleteClientError(failure)
      if (result.active) {
        onRefused(result.text, true)
        return
      }
      setError(result.text)
      setPending(false)
    }
  }

  return (
    <Dialog title="Удалить клиента" pending={pending} onClose={onClose}>
      <p className="clients__note">Этот клиент будет снят с организации.</p>
      {error ? <ErrorMessage>{error}</ErrorMessage> : null}
      <div className="dialog__actions">
        <Button variant="danger" disabled={pending} aria-busy={pending || undefined} onClick={() => void remove()}>
          {pending ? 'Удаляем…' : 'Удалить'}
        </Button>
        <Button variant="quiet" disabled={pending} onClick={onClose}>
          Отмена
        </Button>
      </div>
    </Dialog>
  )
}
