import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { customersApi } from '@/api/customers.ts'
import { isApiError } from '@/api/http.ts'
import type { Customer } from '@/api/types.ts'
import { ClientDialog } from '@/features/clients/ClientDialog.tsx'
import { ClientVisits } from '@/features/clients/client/ClientVisits.tsx'
import { DeleteClientDialog } from '@/features/clients/client/DeleteClientDialog.tsx'
import { useClientCard, type ClientCardState } from '@/features/clients/client/useClientCard.ts'
import { activeClientReason } from '@/features/clients/form.ts'
import { customerName } from '@/features/visits/format.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import './clients.css'
import '@/features/visits/visits.css'

function isMissingClient(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

function useCustomer(id: string) {
  return useQuery({
    queryKey: ['customer', id],
    enabled: id !== '',
    retry: false,
    queryFn: ({ signal }) => customersApi.getById(id, { auth: true, signal }),
  })
}

export function ClientPage() {
  const { id = '' } = useParams()
  const customer = useCustomer(id)
  if (id === '' || (customer.isError && isMissingClient(customer.error))) return <ClientMissing />
  return (
    <div className="clients">
      <h1>Клиент</h1>
      <Link className="text-link" to="/clients">
        Все клиенты
      </Link>
      <CustomerState customer={customer} />
    </div>
  )
}

function ClientMissing() {
  const back = <Link className="button button--normal" to="/clients">К списку</Link>
  return (
    <div className="clients">
      <h1>Клиент</h1>
      <EmptyState title="Клиент не найден" action={back} />
    </div>
  )
}

function CustomerState({ customer }: { customer: ReturnType<typeof useCustomer> }) {
  if (customer.isPending) return <LoadingBlock className="clients__list" bars={[120]} />
  if (customer.isError) {
    const message = errorText(customer.error)
    return <RetryBlock className="clients__list" message={message} onRetry={() => void customer.refetch()} />
  }
  return <ClientCard customer={customer.data} />
}

function ClientCard({ customer }: { customer: Customer }) {
  const card = useClientCard(customer)
  return (
    <>
      <ClientContacts customer={customer} card={card} />
      <ClientVisits query={card.visits} />
      {card.editing ? <EditClient customer={customer} onDone={() => card.setEditing(false)} /> : null}
      {card.confirmDelete ? (
        <DeleteClientDialog
          customerId={customer.id}
          onClose={() => card.setConfirmDelete(false)}
          onRefused={card.refuse}
        />
      ) : null}
    </>
  )
}

function EditClient({ customer, onDone }: { customer: Customer; onDone: () => void }) {
  return <ClientDialog customer={customer} onClose={onDone} onSaved={onDone} />
}

function ClientContacts({ customer, card }: { customer: Customer; card: ClientCardState }) {
  return (
    <section className="visit-card" aria-label="Контакты">
      <h2>{customerName(customer)}</h2>
      <dl className="clients__facts">
        <dt>Телефон</dt>
        <dd>{customer.phone}</dd>
        <dt>Почта</dt>
        <dd>{customer.email?.trim() || 'Не указана'}</dd>
      </dl>
      <ClientActions customer={customer} card={card} />
      {card.removalClosed ? (
        <p className="clients__lock" id="client-delete-block">
          {activeClientReason}
        </p>
      ) : null}
    </section>
  )
}

function ClientActions({ customer, card }: { customer: Customer; card: ClientCardState }) {
  return (
    <div className="clients__actions">
      <Link className="button button--primary" to={`/book?customer=${encodeURIComponent(customer.id)}`}>
        Записать
      </Link>
      <Button variant="normal" onClick={() => card.setEditing(true)}>
        Изменить
      </Button>
      {card.visits.isPending ? null : <DeleteButton card={card} />}
    </div>
  )
}

function DeleteButton({ card }: { card: ClientCardState }) {
  if (card.removalClosed) {
    return (
      <Button variant="danger" disabled aria-describedby="client-delete-block">
        Удалить
      </Button>
    )
  }
  return (
    <Button variant="danger" onClick={() => card.setConfirmDelete(true)}>
      Удалить
    </Button>
  )
}
