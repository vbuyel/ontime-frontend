import { useInfiniteQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { customersApi } from '@/api/customers.ts'
import type { Customer } from '@/api/types.ts'
import { customerSearch } from '@/features/booking/query.ts'
import { PageBody, Pick, PickMeta, useDebounced } from '@/features/booking/steps/common.tsx'
import { ClientDialog } from '@/features/clients/ClientDialog.tsx'
import { customerName } from '@/features/visits/format.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'

/** Search by name or phone, debounced; a typed phone is offered to the new-client form. */
function useCustomerSearch() {
  const [draft, setDraft] = useState('')
  const debounced = useDebounced(draft)
  const search = customerSearch(debounced)
  const customers = useInfiniteQuery({
    queryKey: ['booking', 'customers', search?.phone ?? '', search?.q ?? ''],
    enabled: search !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) => {
      const filter = { phone: search?.phone, q: search?.q, cursor: pageParam, limit: 50 }
      return customersApi.list(filter, { auth: true, signal })
    },
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })
  const waiting = draft.trim() !== '' && draft.trim() !== debounced.trim()
  return { draft, setDraft, waiting, customers, typedPhone: Boolean(customerSearch(draft)?.phone) }
}

type Search = ReturnType<typeof useCustomerSearch>

export function CustomerStep({ onPick }: { onPick: (customer: Customer) => void }) {
  const search = useCustomerSearch()
  const [creating, setCreating] = useState(false)
  return (
    <div className="book__stack">
      <TextField
        label="Имя или телефон"
        type="search"
        value={search.draft}
        autoComplete="off"
        onChange={(event) => search.setDraft(event.target.value)}
      />
      <Button variant="normal" onClick={() => setCreating(true)}>
        Новый клиент
      </Button>
      <CustomerResults search={search} onPick={onPick} />
      {creating ? <NewClient search={search} onClose={() => setCreating(false)} onPick={onPick} /> : null}
    </div>
  )
}

function CustomerResults({ search, onPick }: { search: Search; onPick: (customer: Customer) => void }) {
  if (search.draft.trim() === '') return <EmptyState title="Введите имя или телефон" />
  if (search.waiting || search.customers.isLoading) {
    return (
      <div className="book__list" aria-busy="true" aria-label="Ищем">
        <Skeleton height={72} />
      </div>
    )
  }
  return (
    <PageBody
      query={search.customers}
      emptyTitle="Никого не найдено"
      renderItem={(customer) => <CustomerPick key={customer.id} customer={customer} onPick={onPick} />}
    />
  )
}

function CustomerPick({ customer, onPick }: { customer: Customer; onPick: (customer: Customer) => void }) {
  const meta = <PickMeta>{customer.phone}</PickMeta>
  return <Pick title={customerName(customer)} meta={meta} onClick={() => onPick(customer)} />
}

type NewClientProps = { search: Search; onClose: () => void; onPick: (customer: Customer) => void }

function NewClient({ search, onClose, onPick }: NewClientProps) {
  return (
    <ClientDialog
      customer={null}
      initial={search.typedPhone ? { phone: search.draft.trim() } : undefined}
      onClose={onClose}
      onSaved={(customer) => {
        onClose()
        onPick(customer)
      }}
    />
  )
}
