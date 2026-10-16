import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { Page } from '@/api/http.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

type RecordQuery<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

export function recordItems<T>(query: RecordQuery<T>): T[] {
  return query.data?.pages.flatMap((page) => (Array.isArray(page.items) ? page.items : [])) ?? []
}

export function recordPageBroken<T>(query: RecordQuery<T>): boolean {
  return query.isSuccess && (query.data?.pages.some((page) => !Array.isArray(page.items)) ?? false)
}

type RecordListProps<T> = {
  query: RecordQuery<T>
  emptyTitle: string
  label: string
  render: (item: T) => ReactNode
}

/** A paged journal with its loading, error, empty and "show more" states. */
export function RecordList<T>({ query, emptyTitle, label, render }: RecordListProps<T>) {
  const broken = recordPageBroken(query)
  const items = recordItems(query)
  if (query.isPending) return <LoadingBlock className="settings__list" bars={[72, 72]} />
  if ((query.isError && !query.data) || broken) {
    const message = broken ? 'Сервер вернул непонятный ответ' : errorText(query.error)
    return <RetryBlock className="settings__list" message={message} onRetry={() => void query.refetch()} />
  }
  if (items.length === 0) return <EmptyState title={emptyTitle} />
  const busy = query.isFetching && !query.isFetchingNextPage ? true : undefined
  return (
    <div className="settings__list" aria-label={label} aria-busy={busy}>
      {items.map((item) => render(item))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      <LoadMoreButton query={query} />
    </div>
  )
}
