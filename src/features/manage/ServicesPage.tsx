import { useInfiniteQuery, useQuery, type InfiniteData, type UseInfiniteQueryResult } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { Page } from '@/api/http.ts'
import { servicesApi } from '@/api/services.ts'
import type { Personnel, Service } from '@/api/types.ts'
import { useAuth } from '@/auth/AuthProvider.tsx'
import { DeleteServiceDialog, ServiceDialog } from '@/features/manage/ServiceDialog.tsx'
import {
  loadOrganizationPersonnel,
  masterNames,
  serviceListError,
} from '@/features/manage/serviceForm.ts'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { ServiceFindBar } from '@/features/storefront/ServiceFindBar.tsx'
import { findServices, type ServiceSort } from '@/features/storefront/serviceFind.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { ListCard } from '@/ui/ListCard.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { Status } from '@/ui/Status.tsx'
import { Switch } from '@/ui/Switch.tsx'
import './manage.css'

const pageLimit = 50

type ServicePages = UseInfiniteQueryResult<InfiniteData<Page<Service>>, Error>

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 300)
    return () => window.clearTimeout(timer)
  }, [value])
  return debounced
}

function pageItems(query: ServicePages): Service[] | null {
  const pages = query.data?.pages
  if (!pages) return []
  if (pages.some((page) => !page || !Array.isArray(page.items))) return null
  const seen = new Set<string>()
  return pages.flatMap((page) => page.items).filter((service) => {
    if (!service?.id || seen.has(service.id)) return false
    seen.add(service.id)
    return true
  })
}

export function ServicesPage() {
  const auth = useAuth()
  const organizationId = auth.user?.organization_id ?? ''
  const [draft, setDraft] = useState('')
  const [onlyActive, setOnlyActive] = useState(true)
  const [durationMax, setDurationMax] = useState<number | null>(null)
  const [priceMax, setPriceMax] = useState<number | null>(null)
  const [sort, setSort] = useState<ServiceSort>('price')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [removing, setRemoving] = useState<Service | null>(null)
  const debounced = useDebounced(draft)
  const waiting = draft.trim() !== debounced.trim()
  const q = debounced.trim()

  const services = useInfiniteQuery({
    queryKey: ['services', 'manage', q, onlyActive],
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      servicesApi.list(
        {
          organization_id: organizationId || undefined,
          q: q || undefined,
          active: onlyActive ? true : undefined,
          cursor: pageParam,
          limit: pageLimit,
        },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor || undefined,
  })

  const personnel = useQuery({
    queryKey: ['personnel', 'organization', 'all'],
    retry: false,
    queryFn: ({ signal }) => loadOrganizationPersonnel(signal),
  })

  const rawItems = pageItems(services)
  const broken = rawItems === null
  const items = broken ? null : findServices(rawItems, { durationMax, priceMax, sort })
  const filtered = Boolean(q) || durationMax != null || priceMax != null
  const loadedEmpty = !waiting && services.isSuccess && !broken && items !== null && items.length === 0
  const people = personnel.data ?? []
  const peopleError = personnel.isError
    ? serviceListError(personnel.error, 'Не удалось загрузить мастеров')
    : null

  return (
    <div className="manage">
      <h1>Услуги</h1>
      {organizationId ? null : <ErrorMessage>Организация не найдена</ErrorMessage>}
      <div className="manage__toolbar">
        <ServiceFindBar
          className="manage__find"
          query={draft}
          onQuery={setDraft}
          durationMax={durationMax}
          priceMax={priceMax}
          sort={sort}
          onApply={({ durationMax: nextDuration, priceMax: nextPrice, sort: nextSort }) => {
            setDurationMax(nextDuration)
            setPriceMax(nextPrice)
            setSort(nextSort)
          }}
        />
        <Switch label="Только активные" checked={onlyActive} onCheckedChange={setOnlyActive} />
        {loadedEmpty ? null : (
          <Button variant="primary" disabled={!organizationId} onClick={() => setCreating(true)}>
            Новая услуга
          </Button>
        )}
      </div>
      {personnel.isError ? (
        <div className="manage__list">
          <ErrorMessage>{peopleError}</ErrorMessage>
          <Button variant="normal" onClick={() => void personnel.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}
      {waiting || services.isPending ? (
        <div className="manage__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={96} />
          <Skeleton height={96} />
        </div>
      ) : services.isError && !services.data ? (
        <div className="manage__list">
          <ErrorMessage>{serviceListError(services.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void services.refetch()}>
            Повторить
          </Button>
        </div>
      ) : broken || items === null ? (
        <div className="manage__list">
          <ErrorMessage>Сервер вернул непонятный ответ</ErrorMessage>
          <Button variant="normal" onClick={() => void services.refetch()}>
            Повторить
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title={filtered ? 'Ничего не найдено' : onlyActive ? 'Нет активных услуг' : 'Пока нет услуг'}
          text={
            filtered
              ? 'Нет услуг с таким названием, длительностью или ценой. Смените поиск или фильтр.'
              : onlyActive
                ? 'Снимите «Только активные», чтобы увидеть выключенные.'
                : 'Добавьте услугу в прайс.'
          }
          action={
            <Button variant="primary" disabled={!organizationId} onClick={() => setCreating(true)}>
              Новая услуга
            </Button>
          }
        />
      ) : (
        <div className="manage__list" aria-busy={services.isFetching && !services.isFetchingNextPage ? true : undefined}>
          {items.map((service) => (
            <ServiceRow
              key={service.id}
              service={service}
              people={people}
              peoplePending={personnel.isPending}
              peopleFailed={personnel.isError}
              onEdit={() => setEditing(service)}
              onDelete={() => setRemoving(service)}
            />
          ))}
          {services.isFetchNextPageError ? <ErrorMessage>{serviceListError(services.error)}</ErrorMessage> : null}
          {services.hasNextPage ? (
            <Button variant="normal" disabled={services.isFetchingNextPage} onClick={() => void services.fetchNextPage()}>
              {services.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
            </Button>
          ) : null}
        </div>
      )}
      {creating ? (
        <ServiceDialog
          service={null}
          people={people}
          peoplePending={personnel.isPending}
          peopleError={peopleError}
          organizationId={organizationId}
          onRetryPeople={() => void personnel.refetch()}
          onClose={() => setCreating(false)}
          onSaved={() => setCreating(false)}
        />
      ) : null}
      {editing ? (
        <ServiceDialog
          service={editing}
          people={people}
          peoplePending={personnel.isPending}
          peopleError={peopleError}
          organizationId={organizationId}
          onRetryPeople={() => void personnel.refetch()}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      ) : null}
      {removing ? (
        <DeleteServiceDialog service={removing} onClose={() => setRemoving(null)} onDeleted={() => setRemoving(null)} />
      ) : null}
    </div>
  )
}


function ServiceRow({
  service,
  people,
  peoplePending,
  peopleFailed,
  onEdit,
  onDelete,
}: {
  service: Service
  people: Personnel[]
  peoplePending: boolean
  peopleFailed: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const names = masterNames(service.id, people)
  const master = peopleFailed ? 'Мастер не загрузился' : names.length > 0 ? names.join(', ') : 'Мастер не назначен'
  const cost = typeof service.cost === 'number' ? service.cost : Number(service.cost)

  return (
    <ListCard
      title={service.name}
      meta={`${formatDuration(service.duration_minutes)} · ${Number.isFinite(cost) ? formatPrice(cost, service.currency) : service.currency}`}
    >
      {peoplePending ? <Skeleton width="40%" height={20} /> : <span className="visit-row__line">{master}</span>}
      <Status tone={service.active ? 'success' : 'pending'}>{service.active ? 'Активна' : 'Выключена'}</Status>
      <div className="manage__row-actions">
        <Button variant="normal" onClick={onEdit}>
          Изменить
        </Button>
        <Button variant="danger" onClick={onDelete}>
          Удалить
        </Button>
      </div>
    </ListCard>
  )
}
