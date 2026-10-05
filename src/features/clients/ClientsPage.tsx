import { useInfiniteQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { listCustomers } from '@/api/customers.ts'
import type { Page } from '@/api/http.ts'
import type { Customer } from '@/api/types.ts'
import { customerSearch } from '@/features/booking/query.ts'
import { ClientDialog } from '@/features/clients/ClientDialog.tsx'
import { clientListError } from '@/features/clients/form.ts'
import { customerName } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'
import './clients.css'

const pageLimit = 50

type CustomerPages = UseInfiniteQueryResult<InfiniteData<Page<Customer>>, Error>

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 300)
    return () => window.clearTimeout(timer)
  }, [value])
  return debounced
}

function pageItems(query: CustomerPages): Customer[] {
  return query.data?.pages.flatMap((page) => page.items) ?? []
}

export function ClientsPage() {
  const navigate = useNavigate()
  const [draft, setDraft] = useState('')
  const [creating, setCreating] = useState(false)
  const debounced = useDebounced(draft)
  const waiting = draft.trim() !== debounced.trim()
  const search = customerSearch(debounced)

  const customers = useInfiniteQuery({
    queryKey: ['customers', search?.phone ?? '', search?.q ?? ''],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listCustomers(
        { phone: search?.phone, q: search?.q, cursor: pageParam, limit: pageLimit },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const items = pageItems(customers)
  const phoneDraft = customerSearch(draft)?.phone
  const loadedEmpty = !waiting && customers.isSuccess && items.length === 0

  return (
    <div className="clients">
      <h1>Клиенты</h1>
      <div className="clients__toolbar">
        <TextField
          label="Имя, почта или телефон"
          type="search"
          value={draft}
          autoComplete="off"
          onChange={(event) => setDraft(event.target.value)}
        />
        {loadedEmpty ? null : (
          <Button variant="primary" onClick={() => setCreating(true)}>
            Новый клиент
          </Button>
        )}
      </div>
      {waiting || customers.isPending ? (
        <div className="clients__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      ) : customers.isError && !customers.data ? (
        <div className="clients__list">
          <ErrorMessage>{clientListError(customers.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void customers.refetch()}>
            Повторить
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Никого не найдено"
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              Новый клиент
            </Button>
          }
        />
      ) : (
        <div className="clients__list" aria-busy={customers.isFetching && !customers.isFetchingNextPage ? true : undefined}>
          {items.map((customer) => (
            <ListCard key={customer.id} to={`/clients/${customer.id}`} title={customerName(customer)} meta={customer.phone} />
          ))}
          {customers.isFetchNextPageError ? <ErrorMessage>{clientListError(customers.error)}</ErrorMessage> : null}
          {customers.hasNextPage ? (
            <Button variant="normal" disabled={customers.isFetchingNextPage} onClick={() => void customers.fetchNextPage()}>
              {customers.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
            </Button>
          ) : null}
        </div>
      )}
      {creating ? (
        <ClientDialog
          customer={null}
          initial={phoneDraft ? { phone: draft.trim() } : undefined}
          onClose={() => setCreating(false)}
          onSaved={(customer) => {
            setCreating(false)
            navigate(`/clients/${customer.id}`)
          }}
        />
      ) : null}
    </div>
  )
}
