import { keepPreviousData, useInfiniteQuery, type UseInfiniteQueryResult, type InfiniteData } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { isApiError, type Page } from '@/api/http.ts'
import { homeForRole } from '@/auth/access.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import './storefront.css'

export function useCursorQuery<T>(
  queryKey: readonly unknown[],
  fetchPage: (cursor: string | null, signal: AbortSignal) => Promise<Page<T>>,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey,
    enabled,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchPage(pageParam, signal),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
    placeholderData: keepPreviousData,
  })
}

export function errorText(error: unknown): string {
  if (isApiError(error)) return error.detail
  return 'Нет соединения с сервером'
}

export function isMissing(error: unknown): boolean {
  return isApiError(error) && (error.status === 404 || error.status === 422)
}

export function AccountLink() {
  const auth = useAuth()
  const location = useLocation()

  if (!auth.user) {
    const from = `${location.pathname}${location.search}${location.hash}`
    return (
      <Link className="button button--quiet" to="/login" state={{ from }}>
        Войти
      </Link>
    )
  }

  if (auth.user.role === 'customer') {
    return (
      <Link className="button button--quiet" to="/visits">
        Мои визиты
      </Link>
    )
  }

  const label = auth.user.role === 'staff' ? 'Сегодня' : 'Обзор'
  return (
    <Link className="button button--quiet" to={homeForRole(auth.user.role)}>
      {label}
    </Link>
  )
}

export function StorefrontFrame({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div className="storefront">
      <div className="storefront__top">
        {title ? <h1>{title}</h1> : <Skeleton height={36} width="55%" />}
        <AccountLink />
      </div>
      {children}
    </div>
  )
}

export function SalonMissing() {
  return (
    <StorefrontFrame title="Организация не найдена">
      <p className="storefront__note">Проверьте ссылку организации.</p>
    </StorefrontFrame>
  )
}

export function QueryAlert({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div className="storefront__list">
      <ErrorMessage>{errorText(error)}</ErrorMessage>
      <Button variant="normal" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  )
}

type CursorQuery<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

export function CursorList<T extends { id: string }>({
  query,
  emptyTitle,
  emptyText,
  renderItem,
  transform,
}: {
  query: CursorQuery<T>
  emptyTitle: string
  emptyText?: string
  renderItem: (item: T) => ReactNode
  /** Optional filter/sort on pages already loaded from the API. */
  transform?: (items: T[]) => T[]
}) {
  if (query.isLoading) {
    return (
      <div className="storefront__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={88} />
        <Skeleton height={88} />
      </div>
    )
  }

  if (query.isError && (!query.data || query.isPlaceholderData) && !query.isFetchingNextPage) {
    return <QueryAlert error={query.error} onRetry={() => void query.refetch()} />
  }

  const loaded = query.data?.pages.flatMap((page) => page.items) ?? []
  const items = transform ? transform(loaded) : loaded
  if (items.length === 0) {
    return <EmptyState title={emptyTitle} text={emptyText} />
  }

  return (
    <div className={query.isFetching && !query.isFetchingNextPage ? 'storefront__list storefront__list--busy' : 'storefront__list'} aria-busy={query.isFetching || undefined}>
      {items.map((item) => renderItem(item))}
      {query.isFetchNextPageError ? <ErrorMessage>{errorText(query.error)}</ErrorMessage> : null}
      {query.hasNextPage ? (
        <Button variant="normal" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </Button>
      ) : null}
    </div>
  )
}
