import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { Page } from '@/api/http.ts'
import { errorText } from '@/features/visits/useVisitFacts.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'

type RecordQuery<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

export function recordItems<T>(query: RecordQuery<T>): T[] {
  return query.data?.pages.flatMap((page) => (Array.isArray(page.items) ? page.items : [])) ?? []
}

export function recordPageBroken<T>(query: RecordQuery<T>): boolean {
  return query.isSuccess && (query.data?.pages.some((page) => !Array.isArray(page.items)) ?? false)
}

export function RecordList<T>({
  query,
  emptyTitle,
  label,
  render,
}: {
  query: RecordQuery<T>
  emptyTitle: string
  label: string
  render: (item: T) => ReactNode
}) {
  const broken = recordPageBroken(query)
  const items = recordItems(query)

  if (query.isPending) {
    return (
      <div className="settings__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={72} />
        <Skeleton height={72} />
      </div>
    )
  }

  if ((query.isError && !query.data) || broken) {
    return (
      <div className="settings__list">
        <ErrorMessage>{broken ? 'Сервер вернул непонятный ответ' : errorText(query.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  if (items.length === 0) return <EmptyState title={emptyTitle} />

  return (
    <div className="settings__list" aria-label={label} aria-busy={query.isFetching && !query.isFetchingNextPage ? true : undefined}>
      {items.map((item) => render(item))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      {query.hasNextPage ? (
        <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </div>
  )
}
