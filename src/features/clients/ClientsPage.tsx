import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ClientDialog } from '@/features/clients/ClientDialog.tsx'
import { clientListError } from '@/features/clients/form.ts'
import { useClientSearch, type ClientSearch } from '@/features/clients/list/useClientSearch.ts'
import { customerName } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './clients.css'

export function ClientsPage() {
  const search = useClientSearch()
  const [creating, setCreating] = useState(false)
  const create = () => setCreating(true)
  return (
    <div className="clients">
      <h1>Клиенты</h1>
      <Toolbar search={search} onCreate={create} />
      <ClientResults search={search} onCreate={create} />
      {creating ? <NewClient search={search} onClose={() => setCreating(false)} /> : null}
    </div>
  )
}

function Toolbar({ search, onCreate }: { search: ClientSearch; onCreate: () => void }) {
  return (
    <div className="clients__toolbar">
      <TextField
        label="Имя, почта или телефон"
        type="search"
        value={search.draft}
        autoComplete="off"
        onChange={(event) => search.setDraft(event.target.value)}
      />
      {search.loadedEmpty ? null : <NewClientButton onClick={onCreate} />}
    </div>
  )
}

function NewClientButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="primary" onClick={onClick}>
      Новый клиент
    </Button>
  )
}

function ClientResults({ search, onCreate }: { search: ClientSearch; onCreate: () => void }) {
  const { customers, items } = search
  if (search.waiting || customers.isPending) return <LoadingBlock className="clients__list" bars={[72, 72]} />
  if (customers.isError && !customers.data) {
    const message = clientListError(customers.error)
    return <RetryBlock className="clients__list" message={message} onRetry={() => void customers.refetch()} />
  }
  if (items.length === 0) {
    return <EmptyState title="Никого не найдено" action={<NewClientButton onClick={onCreate} />} />
  }
  return <ClientList search={search} />
}

function ClientList({ search }: { search: ClientSearch }) {
  const { customers, items } = search
  return (
    <div className="clients__list" aria-busy={customers.isFetching && !customers.isFetchingNextPage ? true : undefined}>
      {items.map((customer) => (
        <ListCard
          key={customer.id}
          to={`/clients/${customer.id}`}
          title={customerName(customer)}
          meta={customer.phone}
        />
      ))}
      {customers.isFetchNextPageError ? <ErrorMessage>{clientListError(customers.error)}</ErrorMessage> : null}
      <LoadMoreButton query={customers} />
    </div>
  )
}

/** A new client opens on their own page once saved. */
function NewClient({ search, onClose }: { search: ClientSearch; onClose: () => void }) {
  const navigate = useNavigate()
  return (
    <ClientDialog
      customer={null}
      initial={search.typedPhone ? { phone: search.draft.trim() } : undefined}
      onClose={onClose}
      onSaved={(customer) => {
        onClose()
        navigate(`/clients/${customer.id}`)
      }}
    />
  )
}
