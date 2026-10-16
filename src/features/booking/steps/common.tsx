import type { InfiniteData, UseInfiniteQueryResult, UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { Page } from '@/api/http.ts'
import { isApiError } from '@/api/http.ts'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { LoadingBlock } from '@/ui/LoadingBlock.tsx'
import { LoadMoreButton } from '@/ui/LoadMoreButton.tsx'
import { RetryBlock } from '@/ui/RetryBlock.tsx'

export { useDebounced } from '@/ui/useDebounced.ts'

export function errorText(error: unknown): string {
  if (isApiError(error)) return error.detail
  return 'Нет соединения с сервером'
}

/** Data loaded elsewhere, with its loading state and a retry. */
export type Loaded<T> = {
  data: T
  loading: boolean
  error: unknown
  onRetry: () => void
}

export function StepLoading() {
  return <LoadingBlock className="book__list" bars={[72, 72]} />
}

export function StepRetry({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return <RetryBlock className="book__list" message={errorText(error)} onRetry={onRetry} />
}

type PickProps = {
  title: ReactNode
  meta?: ReactNode
  disabled?: boolean
  pressed?: boolean
  onClick: () => void
}

/** One choice of a wizard step. */
export function Pick({ title, meta, disabled, pressed, onClick }: PickProps) {
  return (
    <button type="button" className="pick" disabled={disabled} aria-pressed={pressed} onClick={onClick}>
      <span className="pick__title">{title}</span>
      {meta}
    </button>
  )
}

export function PickMeta({ children }: { children: ReactNode }) {
  return <span className="pick__meta">{children}</span>
}

type Pages<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

type PageBodyProps<T> = {
  query: Pages<T>
  emptyTitle: string
  emptyText?: string
  renderItem: (item: T) => ReactNode
}

/** A paged list of choices with its loading, error, empty and "show more" states. */
export function PageBody<T extends { id: string }>({ query, emptyTitle, emptyText, renderItem }: PageBodyProps<T>) {
  if (query.isLoading) return <StepLoading />
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  if ((query.isError && !query.data) || (items.length === 0 && query.isError)) {
    return <StepRetry error={query.error} onRetry={() => void query.refetch()} />
  }
  if (items.length === 0) return <EmptyState title={emptyTitle} text={emptyText} />
  return (
    <div className="book__list">
      {items.map((item) => renderItem(item))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      <LoadMoreButton query={query} />
    </div>
  )
}

/** A query's state as a step expects it; `fallback` stands in until data arrives. */
export function loadedFrom<T, F>(query: UseQueryResult<T>, fallback: F): Loaded<T | F> {
  return {
    data: query.data ?? fallback,
    loading: query.isLoading,
    error: query.isError ? query.error : null,
    onRetry: () => void query.refetch(),
  }
}
