import {
  keepPreviousData,
  useInfiniteQuery,
  type InfiniteData,
  type UseInfiniteQueryResult,
  type UseQueryResult,
} from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { isApiError, type Page } from '@/api/http.ts'
import type { Organization, Role } from '@/api/types.ts'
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

function accountTarget(role: Role): { to: string; label: string } {
  if (role === 'customer') return { to: '/visits', label: 'Мои визиты' }
  return { to: homeForRole(role), label: role === 'staff' ? 'Сегодня' : 'Обзор' }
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
  const target = accountTarget(auth.user.role)
  return (
    <Link className="button button--quiet" to={target.to}>
      {target.label}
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

/** What to show until the organization has loaded; null once it has. */
export function organizationFallback(organization: UseQueryResult<Organization>): ReactNode {
  if (organization.isSuccess) return null
  if (!organization.isError) return <StorefrontFrame />
  if (isMissing(organization.error)) return <SalonMissing />
  return (
    <StorefrontFrame title="Организация">
      <QueryAlert error={organization.error} onRetry={() => void organization.refetch()} />
    </StorefrontFrame>
  )
}

type CursorQuery<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

type CursorListProps<T> = {
  query: CursorQuery<T>
  emptyTitle: string
  emptyText?: string
  renderItem: (item: T) => ReactNode
  /** Optional filter/sort on pages already loaded from the API. */
  transform?: (items: T[]) => T[]
}

function ListSkeleton() {
  return (
    <div className="storefront__list" aria-busy="true" aria-label="Загружаем">
      <Skeleton height={88} />
      <Skeleton height={88} />
    </div>
  )
}

function listClass(query: CursorQuery<unknown>): string {
  const busy = query.isFetching && !query.isFetchingNextPage
  return busy ? 'storefront__list storefront__list--busy' : 'storefront__list'
}

type LoadedItemsProps<T> = {
  query: CursorQuery<T>
  items: T[]
  renderItem: (item: T) => ReactNode
}

function LoadedItems<T>({ query, items, renderItem }: LoadedItemsProps<T>) {
  return (
    <div className={listClass(query)} aria-busy={query.isFetching || undefined}>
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

export function CursorList<T extends { id: string }>(props: CursorListProps<T>) {
  const { query, emptyTitle, emptyText, renderItem, transform } = props
  if (query.isLoading) return <ListSkeleton />
  if (query.isError && (!query.data || query.isPlaceholderData) && !query.isFetchingNextPage) {
    return <QueryAlert error={query.error} onRetry={() => void query.refetch()} />
  }
  const loaded = query.data?.pages.flatMap((page) => page.items) ?? []
  const items = transform ? transform(loaded) : loaded
  if (items.length === 0) return <EmptyState title={emptyTitle} text={emptyText} />
  return <LoadedItems query={query} items={items} renderItem={renderItem} />
}
