import { useInfiniteQuery, type UseInfiniteQueryResult, type InfiniteData } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import type { Page } from '@/api/http.ts'
import { listCustomers } from '@/api/customers.ts'
import { listServices } from '@/api/services.ts'
import type { Customer, PaymentType, Personnel, Service, Slot } from '@/api/types.ts'
import { missingStripeKey, paymentOptions } from '@/features/booking/copy.ts'
import { customerSearch } from '@/features/booking/query.ts'
import { stripePublishableKey } from '@/features/booking/stripe.ts'
import { addDays, formatClock, formatDayLabel, mondayOf } from '@/features/booking/time.ts'
import { customerName } from '@/features/visits/format.ts'
import { formatDuration, formatPrice } from '@/features/storefront/format.ts'
import { Button } from '@/ui/Button.tsx'
import { EmptyState } from '@/ui/EmptyState.tsx'
import { ErrorMessage } from '@/ui/ErrorMessage.tsx'
import { SelectField } from '@/ui/SelectField.tsx'
import { Skeleton } from '@/ui/Skeleton.tsx'
import { TextField } from '@/ui/TextField.tsx'
import { isApiError } from '@/api/http.ts'

export function errorText(error: unknown): string {
  if (isApiError(error)) return error.detail
  return 'Нет соединения с сервером'
}

function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), 300)
    return () => window.clearTimeout(timer)
  }, [value])
  return debounced
}

type Pages<T> = UseInfiniteQueryResult<InfiniteData<Page<T>>, Error>

function PageBody<T extends { id: string }>({
  query,
  emptyTitle,
  emptyText,
  renderItem,
}: {
  query: Pages<T>
  emptyTitle: string
  emptyText?: string
  renderItem: (item: T) => ReactNode
}) {
  if (query.isLoading) {
    return (
      <div className="book__list" aria-busy="true" aria-label="Загружаем">
        <Skeleton height={72} />
        <Skeleton height={72} />
      </div>
    )
  }

  if (query.isError && !query.data) {
    return (
      <div className="book__list">
        <ErrorMessage>{errorText(query.error)}</ErrorMessage>
        <Button variant="normal" onClick={() => void query.refetch()}>
          Повторить
        </Button>
      </div>
    )
  }

  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  if (items.length === 0) {
    if (query.isError) {
      return (
        <div className="book__list">
          <ErrorMessage>{errorText(query.error)}</ErrorMessage>
          <Button variant="normal" onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </div>
      )
    }
    return <EmptyState title={emptyTitle} text={emptyText} />
  }

  return (
    <div className="book__list">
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

export function ServiceStep({ orgId, onPick }: { orgId: string; onPick: (service: Service) => void }) {
  const services = useInfiniteQuery({
    queryKey: ['booking', 'services', orgId],
    enabled: orgId !== '',
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listServices(
        { organization_id: orgId, active: true, cursor: pageParam, limit: 50 },
        { auth: true, signal },
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })

  return (
    <PageBody
      query={services}
      emptyTitle="Пока нет услуг"
      emptyText="Организация ещё не добавила услуги."
      renderItem={(service) => (
        <button key={service.id} type="button" className="pick" onClick={() => onPick(service)}>
          <span className="pick__title">{service.name}</span>
          <span className="pick__meta">
            {formatDuration(service.duration_minutes)} · {formatPrice(service.cost, service.currency)}
          </span>
        </button>
      )}
    />
  )
}

export function CustomerStep({ onPick }: { onPick: (customer: Customer) => void }) {
  const [draft, setDraft] = useState('')
  const debounced = useDebounced(draft)
  const search = customerSearch(debounced)
  const waiting = draft.trim() !== '' && draft.trim() !== debounced.trim()

  const customers = useInfiniteQuery({
    queryKey: ['booking', 'customers', search?.phone ?? '', search?.q ?? ''],
    enabled: search !== null,
    initialPageParam: null as string | null,
    retry: false,
    queryFn: ({ pageParam, signal }) =>
      listCustomers({ phone: search?.phone, q: search?.q, cursor: pageParam, limit: 50 }, { auth: true, signal }),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  })

  return (
    <div className="book__stack">
      <TextField
        label="Имя или телефон"
        type="search"
        value={draft}
        autoComplete="off"
        onChange={(event) => setDraft(event.target.value)}
      />
      {draft.trim() === '' ? (
        <EmptyState title="Введите имя или телефон" />
      ) : waiting || customers.isLoading ? (
        <div className="book__list" aria-busy="true" aria-label="Ищем">
          <Skeleton height={72} />
        </div>
      ) : (
        <PageBody
          query={customers}
          emptyTitle="Никого не найдено"
          renderItem={(customer) => (
            <button key={customer.id} type="button" className="pick" onClick={() => onPick(customer)}>
              <span className="pick__title">{customerName(customer)}</span>
              <span className="pick__meta">{customer.phone}</span>
            </button>
          )}
        />
      )}
    </div>
  )
}

export function DayStep({
  today,
  selected,
  onPick,
}: {
  today: string
  selected: string | null
  onPick: (day: string) => void
}) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(selected && selected >= today ? selected : today))
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index))
  const canGoBack = weekStart > mondayOf(today)

  return (
    <div className="book__stack">
      <div className="book__week">
        <Button variant="quiet" disabled={!canGoBack} onClick={() => setWeekStart((current) => addDays(current, -7))}>
          Предыдущая неделя
        </Button>
        <Button variant="quiet" onClick={() => setWeekStart((current) => addDays(current, 7))}>
          Следующая неделя
        </Button>
      </div>
      <div className="book__list">
        {days.map((day) => {
          const past = day < today
          const label = formatDayLabel(day) ?? day
          return (
            <button
              key={day}
              type="button"
              className="pick"
              disabled={past}
              aria-pressed={day === selected}
              onClick={() => onPick(day)}
            >
              <span className="pick__title">
                {label}
                {day === today ? ' · сегодня' : ''}
              </span>
              {past ? <span className="pick__meta">Этот день уже прошёл</span> : null}
            </button>
          )
        })}
      </div>
      <p className="book__note">Дни идут по календарю организации. Прошедшие дни выбрать нельзя.</p>
    </div>
  )
}

export function SlotStep({
  slots,
  loading,
  error,
  onRetry,
  people,
  peopleLoading,
  peopleError,
  onRetryPeople,
  timeZone,
  personnelId,
  canChooseMaster,
  masters,
  onFilter,
  onPick,
}: {
  slots: Slot[]
  loading: boolean
  error: unknown
  onRetry: () => void
  people: Personnel[] | undefined
  peopleLoading: boolean
  peopleError: unknown
  onRetryPeople: () => void
  timeZone: string
  personnelId: string | null
  canChooseMaster: boolean
  masters: Personnel[]
  onFilter: (personnelId: string | null) => void
  onPick: (slot: Slot) => void
}) {
  const visible = slots
    .filter((slot) => !personnelId || slot.personnel_id === personnelId)
    .sort((a, b) => a.start.localeCompare(b.start) || a.personnel_id.localeCompare(b.personnel_id))

  return (
    <div className="book__stack">
      {canChooseMaster && !peopleError ? (
        peopleLoading ? (
          <Skeleton height={44} />
        ) : (
          <SelectField
            label="Мастер"
            placeholder="Все мастера"
            value={personnelId ?? ''}
            options={masters.map((person) => ({ value: person.id, label: person.name }))}
            onChange={(event) => onFilter(event.target.value || null)}
          />
        )
      ) : null}
      {peopleError ? (
        <div className="book__list">
          <ErrorMessage>{errorText(peopleError)}</ErrorMessage>
          <Button variant="normal" onClick={onRetryPeople}>
            Повторить
          </Button>
        </div>
      ) : null}
      {loading ? (
        <div className="book__list" aria-busy="true" aria-label="Загружаем">
          <Skeleton height={72} />
          <Skeleton height={72} />
        </div>
      ) : error ? (
        <div className="book__list">
          <ErrorMessage>{errorText(error)}</ErrorMessage>
          <Button variant="normal" onClick={onRetry}>
            Повторить
          </Button>
        </div>
      ) : visible.length === 0 ? (
        <EmptyState title="В этот день нет свободного времени" />
      ) : (
        <div className="book__list">
          {visible.map((slot) => {
            const start = formatClock(slot.start, timeZone)
            const end = formatClock(slot.end, timeZone)
            const found = people?.find((person) => person.id === slot.personnel_id)?.name.trim()
            const name = peopleError || peopleLoading ? null : found || 'Мастер'
            const when = start && end ? `${start}–${end}` : 'Время организации неизвестно'
            return (
              <button
                key={`${slot.personnel_id}-${slot.start}`}
                type="button"
                className="pick"
                onClick={() => onPick(slot)}
              >
                <span className="pick__title">{when}</span>
                {name ? (
                  <span className="pick__meta">{name}</span>
                ) : peopleError ? null : (
                  <Skeleton width={120} height={20} />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function PayStep({
  price,
  priceError,
  onRetryPrice,
  paymentType,
  pending,
  onSelect,
  onSubmit,
}: {
  price: string | null
  priceError: string | null
  onRetryPrice: () => void
  paymentType: PaymentType | null
  pending: boolean
  onSelect: (type: PaymentType) => void
  onSubmit: () => void
}) {
  const blocked = paymentType !== null && stripePublishableKey() === ''
  const label = pending ? 'Записываем…' : 'Перейти к карте'

  return (
    <div className="book__stack">
      {priceError ? (
        <div className="book__list">
          <ErrorMessage>{priceError}</ErrorMessage>
          <Button variant="normal" onClick={onRetryPrice}>
            Повторить
          </Button>
        </div>
      ) : price ? (
        <p className="book__note">Цена услуги: {price}</p>
      ) : (
        <Skeleton height={24} />
      )}
      <p className="book__note">
        Коммисия и сумма к списанию придут от организации, здесь они не пересчитываются. Срок подтверждения тоже считает организация.
      </p>
      {blocked ? <ErrorMessage>{missingStripeKey}</ErrorMessage> : null}
      <fieldset className="book__stack">
        <legend className="book__legend">Как оплатить</legend>
        {paymentOptions.map((option) => (
          <label key={option.type} className={paymentType === option.type ? 'choice choice--selected' : 'choice'}>
            <input
              type="radio"
              name="payment_type"
              value={option.type}
              checked={paymentType === option.type}
              onChange={() => onSelect(option.type)}
            />
            <span className="choice__body">
              <span className="choice__title">{option.title}</span>
              <span className="choice__text">{option.text}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="button" variant="primary" disabled={pending || blocked || paymentType === null} onClick={onSubmit}>
        {label}
      </Button>
    </div>
  )
}
